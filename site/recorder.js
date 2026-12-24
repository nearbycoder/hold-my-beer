// Save the spectator camera only. The WebXR framebuffer and passthrough are
// never read. Keep the recording local until a player invokes the share sheet.
export class SpillClip {
  static type(){
    return typeof MediaRecorder!=='undefined'&&HTMLCanvasElement.prototype.captureStream&&
      ['video/webm;codecs=vp9','video/webm;codecs=vp8','video/mp4','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
  }
  begin(canvas){
    this.release()
    const mimeType=SpillClip.type()
    if(!mimeType)return false
    try{
      const stream=this.stream=canvas.captureStream(30)
      const recorder=this.recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:5500000})
      const parts=[]
      recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
      this.ready=new Promise(resolve=>{
        recorder.onstop=()=>{
          stream.getTracks().forEach(t=>t.stop())
          if(this.recorder===recorder&&parts.length){
            const file=new File(parts,['hold-my-beer.'+(mimeType.includes('mp4')?'mp4':'webm')],{type:mimeType.split(';')[0]})
            this.file=file
            this.url=URL.createObjectURL(file)
          }
          resolve(!!this.file)
        }
        recorder.onerror=()=>{stream.getTracks().forEach(t=>t.stop());resolve(false)}
      })
      recorder.start(450)
      return true
    }catch{this.release();return false}
  }
  get active(){return this.recorder?.state==='recording'}
  async finish(){
    if(this.active)this.recorder.stop()
    return this.ready
  }
  download(){
    if(!this.file)return
    const a=document.createElement('a')
    a.href=this.url;a.download=this.file.name;a.click()
  }
  get shareable(){return this.file&&navigator.canShare?.({files:[this.file]})}
  share(){if(this.shareable)return navigator.share({title:'Hold My Beer',files:[this.file]})}
  release(){
    if(this.active)this.recorder.stop()
    this.recorder=null
    this.stream?.getTracks().forEach(t=>t.stop())
    if(this.url)URL.revokeObjectURL(this.url)
    this.file=this.url=this.ready=this.stream=null
  }
}
