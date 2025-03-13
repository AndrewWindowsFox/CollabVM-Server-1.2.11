import EventEmitter from 'events';
import { VMState } from '@computernewb/superqemu';
import { execaCommand } from 'execa';
import pino from 'pino';
import { VncDisplay } from '../../display/vnc.js';
function Clamp(input, min, max) {
    return Math.min(Math.max(input, min), max);
}
async function Sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
export default class VNCVM extends EventEmitter {
    def;
    logger;
    vnc = null;
    state = VMState.Stopped;
    constructor(def) {
        super();
        this.def = def;
        // TODO: Now that we're using an actual structured logger can we please
        this.logger = pino({ name: `CVMTS.VNCVM/${this.def.vncHost}:${this.def.vncPort}` });
    }
    async Reset() {
        if (this.def.restoreCmd)
            await execaCommand(this.def.restoreCmd, { shell: true });
        else {
            await this.Stop();
            await Sleep(1000);
            await this.Start();
        }
    }
    Connect() {
        if (this.vnc) {
            this.Disconnect();
        }
        this.vnc = new VncDisplay({
            host: this.def.vncHost,
            port: this.def.vncPort
        });
        let self = this;
        this.vnc.on('connected', () => {
            self.logger.info('Connected');
            self.SetState(VMState.Started);
        });
    }
    Disconnect() {
        if (this.vnc) {
            this.vnc.Disconnect();
            this.vnc.removeAllListeners();
            this.vnc = null;
        }
    }
    SetState(newState) {
        this.state = newState;
        this.emit('statechange', newState);
    }
    StartDisplay() {
        this.logger.info('Connecting to VNC server');
        this.Connect();
    }
    async Start() {
        if (this.def.startCmd)
            await execaCommand(this.def.startCmd, { shell: true });
        this.SetState(VMState.Started);
    }
    async Stop() {
        this.logger.info('Disconnecting');
        this.Disconnect();
        if (this.def.stopCmd)
            await execaCommand(this.def.stopCmd, { shell: true });
        this.SetState(VMState.Stopped);
    }
    async Reboot() {
        if (this.def.rebootCmd)
            await execaCommand(this.def.rebootCmd, { shell: true });
    }
    async MonitorCommand(command) {
        // TODO: This can maybe run a specified command?
        return 'This VM does not support monitor commands.';
    }
    GetDisplay() {
        return this.vnc;
    }
    GetState() {
        return this.state;
    }
    SnapshotsSupported() {
        return true;
    }
    Events() {
        return this;
    }
}
