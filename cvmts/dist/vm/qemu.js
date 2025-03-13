import { QemuVM, VMState } from '@computernewb/superqemu';
import { VncDisplay } from '../display/vnc.js';
import pino from 'pino';
import { QemuResourceLimitedLauncher } from './qemu_launcher.js';
// shim over superqemu because it diverges from the VM interface
export class QemuVMShim {
    vm;
    display = null;
    logger;
    cg_launcher = null;
    resource_limits = null;
    constructor(def, resourceLimits) {
        this.logger = pino({ name: `CVMTS.QemuVMShim/${def.id}` });
        if (resourceLimits) {
            if (process.platform == 'linux') {
                this.resource_limits = resourceLimits;
                this.cg_launcher = new QemuResourceLimitedLauncher(def.id, resourceLimits);
                this.vm = new QemuVM(def, this.cg_launcher);
            }
            else {
                // Just use the default Superqemu launcher on non-Linux platforms,
                // .. regardless of if resource control is (somehow) enabled.
                this.logger.warn({ platform: process.platform }, 'Resource control is not supported on this platform. Please remove or comment it out from your configuration.');
                this.vm = new QemuVM(def);
            }
        }
        else {
            this.vm = new QemuVM(def);
        }
        this.vm.on('statechange', async (newState) => {
            if (newState == VMState.Started) {
                await this.PlaceVCPUThreadsIntoCGroup();
            }
        });
    }
    Start() {
        return this.vm.Start();
    }
    async Stop() {
        await this.vm.Stop();
        this.display?.Disconnect();
        this.display = null;
    }
    Reboot() {
        return this.vm.Reboot();
    }
    Reset() {
        return this.vm.Reset();
    }
    MonitorCommand(command) {
        return this.vm.MonitorCommand(command);
    }
    async PlaceVCPUThreadsIntoCGroup() {
        let pin_vcpu_threads = false;
        if (this.cg_launcher) {
            // messy as all hell but oh well
            if (this.resource_limits?.limitProcess == undefined) {
                pin_vcpu_threads = true;
            }
            else {
                pin_vcpu_threads = !this.resource_limits?.limitProcess;
            }
            if (pin_vcpu_threads) {
                // Get all vCPUs and pin them to the CGroup.
                let cpu_res = await this.vm.QmpCommand('query-cpus-fast', {});
                for (let cpu of cpu_res) {
                    this.logger.info(`Placing vCPU thread with TID ${cpu['thread-id']} to cgroup`);
                    this.cg_launcher.group.AttachThread(cpu['thread-id']);
                }
            }
        }
    }
    StartDisplay() {
        // boot it up
        let info = this.vm.GetDisplayInfo();
        if (info == null)
            throw new Error('its dead jim');
        switch (info.type) {
            case 'vnc-tcp':
                this.display = new VncDisplay({
                    host: info.host || '127.0.0.1',
                    port: info.port || 5900,
                    path: null
                });
                break;
            case 'vnc-uds':
                this.display = new VncDisplay({
                    path: info.path
                });
                break;
        }
        let self = this;
        this.display?.on('connected', () => {
            // The VM can now be considered started
            self.logger.info('Display connected');
        });
        // now that QMP has connected, connect to the display
        self.display?.Connect();
    }
    GetDisplay() {
        return this.display;
    }
    GetState() {
        return this.vm.GetState();
    }
    SnapshotsSupported() {
        return this.vm.SnapshotsSupported();
    }
    Events() {
        return this.vm;
    }
}
