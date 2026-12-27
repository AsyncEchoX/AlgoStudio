'use strict'
const { spawn } = require('node:child_process')
const { randomBytes } = require('node:crypto')
const { join, resolve } = require('node:path')
const { createInterface } = require('node:readline')
const { existsSync } = require('node:fs')
const WebSocket = require('ws')

/** 只存在于主进程。渲染器没有端口、令牌、文件系统或任意 HTTP 访问权。 */
class Backend {
  constructor({ resources, data, java, jar }) {
    this.data = resolve(data)
    this.jar =
      jar ||
      (resources
        ? join(resources, 'backend', 'algostudio.jar')
        : resolve(__dirname, '../backend/build/libs/algostudio.jar'))
    const javaHome = resources ? join(resources, 'runtime') : process.env.JAVA_HOME
    this.java =
      java ||
      (javaHome ? join(javaHome, 'bin', process.platform === 'win32' ? 'java.exe' : 'java') : 'java')
    this.token = randomBytes(32).toString('base64url')
    this.closed = false
    this.origin = null
    this.socket = null
    this.process = null
  }

  async start() {
    if (this.ready) return this.ready
    this.closed = false
    this.ready = this.launch().catch(async (error) => {
      await this.stop()
      throw error
    })
    return this.ready
  }

  async launch() {
    if (!existsSync(this.jar)) throw Error('未找到后端程序，请检查安装包。')
    const child = (this.process = spawn(
      this.java,
      [
        '-Xms32m',
        '-Xmx160m',
        '-XX:ActiveProcessorCount=2',
        '-XX:+UseSerialGC',
        '-XX:TieredStopAtLevel=1',
        '-Dfile.encoding=UTF-8',
        '-Djava.awt.headless=true',
        '-jar',
        this.jar,
      ],
      {
        windowsHide: true,
        detached: process.platform !== 'win32',
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...process.env,
          ALGO_TOKEN: this.token,
          ALGO_DATA: this.data,
          ALGO_PARENT_PID: String(process.pid),
        },
      },
    ))
    let tail = ''
    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Java 服务启动超过 30 秒。')), 30000)
      timer.unref()
      const lines = createInterface({ input: child.stdout })
      const errors = createInterface({ input: child.stderr })
      const remember = (line) => {
        tail = (tail + '\n' + line.replaceAll(this.token, '***')).slice(-2048)
      }
      errors.on('line', remember)
      lines.on('line', (line) => {
        if (!line.startsWith('ALGO_READY ')) {
          remember(line)
          return
        }
        try {
          const { port } = JSON.parse(line.slice(11))
          if (Number.isInteger(port) && port > 0 && port < 65536) {
            clearTimeout(timer)
            resolve(port)
          }
        } catch {
          /* 忽略非协议日志 */
        }
      })
      child.once('error', (error) => {
        clearTimeout(timer)
        reject(Error('无法启动 Java 21，' + error.message))
      })
      child.once('exit', (code) => {
        clearTimeout(timer)
        if (this.process === child) {
          this.origin = null
          this.ready = null
          this.socket?.terminate()
        }
        reject(Error('Java 服务已停止（' + code + '）' + tail))
      })
    })
    if (this.closed) throw Error('应用已退出')
    this.origin = 'http://127.0.0.1:' + port
    return this.send('/api/health')
  }

  headers() {
    return { Authorization: 'Bearer ' + this.token, 'Content-Type': 'application/json' }
  }
  async send(path, method = 'GET', data = undefined) {
    if (!this.origin || this.closed) throw Error('Java 服务不可用')
    const response = await fetch(this.origin + path, {
      method,
      headers: this.headers(),
      body: data === undefined ? undefined : JSON.stringify(data),
      signal: AbortSignal.timeout(path === '/api/run' ? 45000 : 10000),
      redirect: 'error',
    })
    const obj = await response.json().catch(() => ({}))
    if (!response.ok) throw Error(obj.message || obj.error || '请求失败（' + response.status + '）')
    return obj
  }

  async request(action, value) {
    if (this.closed) throw Error('后端已关闭')
    await this.start()
    switch (action) {
      case 'health':
        return this.send('/api/health')
      case 'load':
        return this.send('/api/state')
      case 'save': {
        if (!value || !/^[\w.-]{1,128}$/.test(value.key) || ['.', '..'].includes(value.key))
          throw Error('存储键无效')
        return this.send('/api/state/' + value.key, 'PUT', value.data)
      }
      case 'run':
        return this.send('/api/run', 'POST', value)
      case 'stop':
        return this.send('/api/run', 'DELETE')
      default:
        throw Error('未知的桌面操作')
    }
  }

  async debug(message, notify) {
    if (this.closed) throw Error('后端已关闭')
    if (message.type !== 'start') {
      if (!this.socket || this.socket.readyState !== WebSocket.OPEN) throw Error('实时调试尚未开始。')
      this.socket.send(JSON.stringify(message))
      return
    }
    await this.start()
    if (this.socket) throw Error('上次实时调试仍在运行。')
    const socket = (this.socket = new WebSocket(this.origin.replace('http:', 'ws:') + '/api/debug', {
      headers: { Authorization: 'Bearer ' + this.token },
      handshakeTimeout: 10000,
      maxPayload: 16 * 1024 * 1024,
    }))
    let complete = false
    const finish = () => {
      complete = true
      if (this.socket === socket) this.socket = null
    }
    socket.on('message', (text) => {
      try {
        const packet = JSON.parse(String(text))
        if (packet.type === 'done' || packet.type === 'error') {
          finish()
          socket.close()
        }
        notify(packet)
      } catch {
        socket.terminate()
      }
    })
    socket.on('close', () => {
      if (!complete) {
        finish()
        if (!this.closed) notify({ type: 'error', message: '调试连接已断开。' })
      }
    })
    socket.on('error', (error) => {
      if (!complete) {
        finish()
        notify({ type: 'error', message: error.message })
      }
    })
    socket.on('open', () => socket.send(JSON.stringify(message)))
  }

  async stop() {
    this.closed = true
    this.socket?.terminate()
    this.socket = null
    const child = this.process
    this.ready = null
    this.origin = null
    if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return
    await new Promise((resolve) => {
      const timeout = setTimeout(() => {
        try {
          child.kill('SIGKILL')
        } catch {}
        resolve()
      }, 4500)
      child.once('exit', () => {
        clearTimeout(timeout)
        resolve()
      })
      if (process.platform === 'win32') {
        const killer = spawn(
          join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe'),
          ['/pid', String(child.pid), '/t', '/f'],
          { windowsHide: true, stdio: 'ignore' },
        )
        killer.once('error', () => child.kill())
        killer.once('exit', (code) => {
          if (code !== 0 && child.exitCode === null) child.kill()
        })
      } else {
        try {
          process.kill(-child.pid, 'SIGTERM')
        } catch {
          child.kill()
        }
      }
    })
  }
}
module.exports = { Backend }
