const { createServer } = require('node:net');

function smtpReceiver(messages) {
  return createServer(socket => {
    let buffer = '';
    let message;
    socket.write('220 localhost test SMTP\r\n');
    socket.on('data', chunk => {
      buffer += chunk.toString();
      let newline;
      while ((newline = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 2);
        if (message) {
          if (line !== '.') message.push(line);
          else {
            messages.push(message.join('\r\n').replace(/=\r\n/g, ''));
            message = undefined;
            socket.write('250 Queued\r\n');
          }
        } else if (line === 'DATA') {
          message = [];
          socket.write('354 End with dot\r\n');
        } else if (line === 'QUIT') socket.end('221 Bye\r\n');
        else socket.write('250 OK\r\n');
      }
    });
  });
}

module.exports = { smtpReceiver };
