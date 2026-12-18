import { io } from 'socket.io-client'

const url = 'http://localhost:4000'
const host = io(url)

host.on('lobby:update', (s: any) => {
  console.log('LOBBY:', s.participants.map((p: any) => p.name), `${s.durationSec}s`)
})

host.on('connect', () => {
  host.emit('room:create', (res: any) => {
    console.log('created room', res.code)

    host.emit('race:setDuration', { code: res.code, hostToken: res.hostToken, durationSec: 60 }, console.log)
    host.emit('participant:add', { code: res.code, hostToken: res.hostToken, name: 'Ben' }, console.log)

    const player = io(url)
    player.on('connect', () => {
      player.emit('room:join', { code: res.code, name: 'Anna' }, (r: any) => console.log('join:', r.ok, r.name))
      player.emit('room:join', { code: res.code, name: 'anna' }, (r: any) => console.log('dup join:', r.ok, r.name))
    })

    // A wrong token must be rejected:
    setTimeout(() => {
      host.emit('participant:add', { code: res.code, hostToken: 'wrong', name: 'Hacker' }, (r: any) => {
        console.log('bad token:', r)
        process.exit(0)
      })
    }, 800)
  })
})