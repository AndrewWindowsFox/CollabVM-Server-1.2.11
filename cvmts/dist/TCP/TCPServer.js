import EventEmitter from 'events';
import { Server } from 'net';
import TCPClient from './TCPClient.js';
import { IPDataManager } from '../IPData.js';
import { User } from '../User.js';
import pino from 'pino';
export default class TCPServer extends EventEmitter {
    listener;
    Config;
    logger = pino({ name: 'CVMTS.TCPServer' });
    clients;
    banmgr;
    constructor(config, banmgr) {
        super();
        this.Config = config;
        this.listener = new Server();
        this.clients = [];
        this.listener.on('connection', (socket) => this.onConnection(socket));
        this.banmgr = banmgr;
    }
    async onConnection(socket) {
        this.logger.info(`New TCP connection from ${socket.remoteAddress}`);
        if (await this.banmgr.isIPBanned(socket.remoteAddress)) {
            socket.write('6.banned;');
            socket.destroy();
            return;
        }
        var client = new TCPClient(socket);
        this.clients.push(client);
        this.emit('connect', new User(client, IPDataManager.GetIPData(client.getIP()), this.Config));
    }
    start() {
        this.listener.listen(this.Config.tcp.port, this.Config.tcp.host, () => {
            this.logger.info(`TCP server listening on ${this.Config.tcp.host}:${this.Config.tcp.port}`);
        });
    }
    stop() {
        this.listener.close();
    }
}
