import {Server,Room} from '@colyseus/core';
import {WebSocketTransport} from '@colyseus/ws-transport';
class AirRoom extends Room {
  onCreate(){
    this.maxClients=8;
    this.setPrivate(true);
    this.onMessage('cursor',(client,data)=>{
      if(!Number.isInteger(data?.index)||data.index<0||data.index>=100||
        !Number.isFinite(data.t)||data.t<0||data.t>1)return;
      this.broadcast('cursor',{index:data.index,t:data.t},{except:client});
    });
  }
}
const server=new Server({transport:new WebSocketTransport(),greet:false});
server.define('airreel',AirRoom);
await server.listen(2567,'127.0.0.1');
console.log('AirReel rooms: ws://127.0.0.1:2567');
if(process.argv.includes('--test')){
  const {Client}=await import('@colyseus/sdk');
  const client=new Client('ws://127.0.0.1:2567');
  const a=await client.create('airreel'),b=await client.joinById(a.roomId);
  const timeout=setTimeout(()=>process.exit(1),5000);
  b.onMessage('cursor',data=>{
    clearTimeout(timeout);
    console.log('Cursor received',data);
    process.exit(data.index===1&&data.t===.25?0:1);
  });
  a.send('cursor',{index:1,t:.25});
}
