import EventEmitter from 'events';
import { execaCommand } from 'execa';
import { CGroup } from '../util/cgroup.js';
function MakeValuesFromLimits(limits) {
    let option_array = [];
    // The default period is 100 ms, which matches cgroups2 defaults.
    let periodUs = 100 * 1000;
    // Convert a user-configured period to us, since that's what cgroups2 expects.
    if (limits.periodMs)
        periodUs = limits.periodMs * 1000;
    if (limits.cpuUsageMax) {
        // cpu.max
        option_array.push({
            controller: 'cpu',
            key: 'max',
            value: `${(limits.cpuUsageMax / 100) * periodUs} ${periodUs}`
        });
    }
    if (limits.runOnCpus) {
        // Make sure a CPU is not specified more than once. Bit hacky but oh well
        let unique = [...new Set(limits.runOnCpus)];
        option_array.push({
            controller: 'cpuset',
            key: 'cpus',
            value: `${unique.join(',')}`
        });
    }
    return option_array;
}
// A process automatically placed in a given cgroup.
class CGroupLimitedProcess extends EventEmitter {
    process;
    stdin = null;
    stdout = null;
    stderr = null;
    root_cgroup;
    cgroup;
    id;
    limits;
    constructor(cgroup_root, id, limits, command, opts) {
        super();
        this.root_cgroup = cgroup_root;
        this.cgroup = cgroup_root.GetSubgroup(id);
        this.id = id;
        this.limits = limits;
        if (!this.limits.limitProcess)
            this.limits.limitProcess = false;
        this.process = execaCommand(command, opts);
        this.stdin = this.process.stdin;
        this.stdout = this.process.stdout;
        this.stderr = this.process.stderr;
        let self = this;
        this.process.on('spawn', () => {
            self.initCgroup();
            if (self.limits.limitProcess) {
                // it should have one!
                self.cgroup.AttachProcess(self.process.pid);
            }
            self.emit('spawn');
        });
        this.process.on('exit', (code) => {
            self.emit('exit', code);
        });
    }
    initCgroup() {
        // Set cgroup keys.
        for (const val of MakeValuesFromLimits(this.limits)) {
            let controller = this.cgroup.GetController(val.controller);
            controller.WriteValue(val.key, val.value);
        }
    }
    kill(signal) {
        return this.process.kill(signal);
    }
    dispose() {
        this.stdin = null;
        this.stdout = null;
        this.stderr = null;
        this.root_cgroup.DeleteSubgroup(this.id);
        this.process.removeAllListeners();
        this.removeAllListeners();
    }
}
export class QemuResourceLimitedLauncher {
    limits;
    name;
    root;
    group;
    constructor(name, limits) {
        this.root = CGroup.Self();
        // Make sure
        if (limits.runOnCpus) {
            this.root.InitControllers(true);
        }
        else {
            this.root.InitControllers(false);
        }
        this.name = name;
        this.limits = limits;
        // XXX figure something better out
        this.group = this.root.GetSubgroup(this.name);
    }
    launch(command, opts) {
        return new CGroupLimitedProcess(this.root, this.name, this.limits, command, opts);
    }
}
