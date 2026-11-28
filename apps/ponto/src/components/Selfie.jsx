import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { CameraOff, Loader2 } from 'lucide-react'

/**
 * Prévia da câmera frontal. Pelo ref: capturar() -> JPEG em base64 (sem prefixo) ou null.
 * onEstado('carregando' | 'pronta' | 'erro')
 */
const Selfie = forwardRef(function Selfie({ onEstado, children }, ref) {
  const video = useRef(null)
  const [estado, setEstado] = useState('carregando')
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let stream
    let cancelado = false
    const mudar = (e) => {
      if (cancelado) return
      setEstado(e)
      onEstado?.(e)
    }
    mudar('carregando')
    ;(async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('sem câmera')
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
          audio: false,
        })
        if (cancelado) return stream.getTracks().forEach((t) => t.stop())
        video.current.srcObject = stream
        await video.current.play().catch(() => {})
        mudar('pronta')
      } catch {
        mudar('erro')
      }
    })()
    return () => {
      cancelado = true
      stream?.getTracks().forEach((t) => t.stop())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tentativa])

  useImperativeHandle(ref, () => ({
    tentarDeNovo: () => setTentativa((t) => t + 1),
    capturar() {
      const v = video.current
      if (!v || !v.videoWidth) return null
      // recorte quadrado do centro, 320x320 — suficiente para reconhecer o rosto.
      // WebP (~8-12 KB); se o celular não gerar WebP (iPhone antigo), cai para JPEG (~15 KB).
      const TAM = 320
      const lado = Math.min(v.videoWidth, v.videoHeight)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = TAM
      const ctx = canvas.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(v, (v.videoWidth - lado) / 2, (v.videoHeight - lado) / 2, lado, lado, 0, 0, TAM, TAM)
      const webp = canvas.toDataURL('image/webp', 0.6)
      const url = webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.6)
      return url.split(',')[1]
    },
  }))

  return (
    <div className="relative mx-auto aspect-square w-full max-w-64 overflow-hidden rounded-3xl bg-sand-900">
      <video ref={video} playsInline muted className="size-full -scale-x-100 object-cover" />
      {estado === 'carregando' && (
        <div className="absolute inset-0 grid place-items-center text-sand-300">
          <Loader2 className="size-8 animate-spin" />
        </div>
      )}
      {estado === 'erro' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-sm text-sand-200">
          <CameraOff className="size-8" />
          Não foi possível abrir a câmera. Permita o acesso à câmera para este app.
        </div>
      )}
      {estado === 'pronta' && <div className="pointer-events-none absolute inset-6 rounded-full border-2 border-dashed border-white/50" />}
      {children}
    </div>
  )
})

export default Selfie
