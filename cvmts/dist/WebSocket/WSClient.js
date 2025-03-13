import { WebSocket } from 'ws';
import EventEmitter from 'events';
import pino from 'pino';
export default class WSClient extends EventEmitter {
    socket;
    ip;
    logger = pino({ name: "CVMTS.WebsocketClient" });
    constructor(ws, ip) {
        super();
        this.socket = ws;
        this.ip = ip;
        this.socket.on('message', (buf, isBinary) => {
            // Close the user's connection if they send a non-string message
            if (isBinary) {
                this.close();
                return;
            }
            this.emit('msg', buf.toString('utf-8'));
        });
        this.socket.on('error', (err) => {
            this.logger.error(err, 'WebSocket recv error');
        });
        this.socket.on('close', () => {
            this.emit('disconnect');
        });
    }
    isOpen() {
        return this.socket.readyState === WebSocket.OPEN;
    }
    getIP() {
        return this.ip;
    }
    send(msg) {
        return new Promise((res, rej) => {
            if (!this.isOpen())
                return res();
            this.socket.send(msg, (err) => {
                if (err) {
                    this.logger.error(err, 'WebSocket send error');
                    this.close();
                    res();
                    return;
                }
                res();
            });
        });
    }
    sendBinary(msg) {
        return new Promise((res, rej) => {
            if (!this.isOpen())
                return res();
            this.socket.send(msg, (err) => {
                if (err) {
                    this.logger.error(err, 'WebSocket send error');
                    this.close();
                    res();
                    return;
                }
                res();
            });
        });
    }
    close() {
        if (this.isOpen()) {
            // While this seems counterintutive, do note that the WebSocket protocol
            // *sends* a data frame whilist closing a connection. Therefore, if the other end
            // has forcibly hung up (closed) their connection, the best way to handle that
            // is to just let the inner TCP socket propegate that, which `ws` will do for us.
            // Otherwise, we'll try to send data to a closed client then SIGPIPE.
            this.socket.close();
        }
    }
}
