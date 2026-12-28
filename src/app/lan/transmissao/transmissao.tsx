"use client";
import { CheckCircle, CircleNotch, DownloadSimple, MonitorPlay } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { EstadoLan } from "@/aplicacao/lan/estado";
import { Marca } from "../componentes";
import { useEstado } from "../use-estado";
import { Palco } from "./palco";
import { useClipes } from "./use-clipes";
import { useCamera, type SituacaoDaCamera } from "./use-camera";
import { useJogo, type SituacaoDaPonte } from "./use-jogo";

type OpcoesDeCaptura = DisplayMediaStreamOptions & { selfBrowserSurface?: "exclude"; surfaceSwitching?: "exclude"; monitorTypeSurfaces?: "include"; video: MediaTrackConstraints & { cursor: "never" } };
// O som fica com o próprio CS2: capturar também daria eco na TV.
const CAPTURA: OpcoesDeCaptura = {
  // Até 4K: o navegador entrega o tamanho da janela, sem aumentar. Sem o ponteiro do mouse na TV.
  video: { frameRate: { ideal: 60 }, width: { ideal: 3840 }, height: { ideal: 2160 }, cursor: "never" },
  audio: false, selfBrowserSurface: "exclude", surfaceSwitching: "exclude", monitorTypeSurfaces: "include",
};

const BOTAO = "min-h-11 cursor-pointer rounded-componente px-3 font-semibold whitespace-nowrap hover:bg-white/15";

const AVISOS: Record<SituacaoDaPonte, string> = {
  PROCURANDO: "Procurando o programa neste computador. Se o navegador pedir acesso à rede local, permita.",
  SEM_CS2: "Programa aberto. Falta o CS2 enviar os dados: abra o jogo, ou feche e abra de novo se ele já estava aberto.",
  RECEBENDO: "Recebendo os dados do CS2.",
};

const CAMERA: Record<SituacaoDaCamera, string> = {
  ESPERANDO: "Câmera automática", FILMANDO: "Câmera automática", SEM_FOCO: "Câmera parada: abra o CS2", FECHADA: "Câmera: abra o 3664-camera",
};

export function Transmissao({ inicial }: { inicial: EstadoLan }) {
  const { estado, conectado } = useEstado(inicial);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [aberta, setAberta] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const { jogo, ponte } = useJogo(true);
  const [comCamera, setComCamera] = useState(true);
  const [qualidade, setQualidade] = useState("");
  const [comAlto, setComAlto] = useState(true);
  const camera = useCamera(jogo, aberta && comCamera, comAlto);
  const clipes = useClipes(aberta ? stream : null, jogo);

  const capturar = async () => {
    setErro(null);
    if (!navigator.mediaDevices?.getDisplayMedia) return setErro("Este navegador não captura a tela. Abra esta página no Chrome ou no Edge, em um computador.");
    try {
      const novo = await navigator.mediaDevices.getDisplayMedia(CAPTURA);
      const faixa = novo.getVideoTracks()[0];
      faixa.contentHint = "motion";
      // CS2 fechado ou compartilhamento encerrado: volta para o telão sem ninguém mexer.
      faixa.addEventListener("ended", () => setStream((s) => (s === novo ? null : s)));
      setStream((antigo) => { antigo?.getTracks().forEach((t) => t.stop()); return novo; });
      setAberta(true);
    } catch (e) {
      setErro(e instanceof DOMException && e.name === "NotAllowedError" ? "Nenhuma janela foi escolhida. Tente de novo e escolha o Counter-Strike 2." : "Não consegui capturar o jogo. Tente de novo.");
    }
  };

  if (aberta) {
    return (
      <Palco
        estado={estado} conectado={conectado} jogo={jogo} filme={stream && <Filme stream={stream} medir={setQualidade} />}
        extra={<>
          {stream && qualidade && <span className="px-3 whitespace-nowrap tabular-nums">Vídeo: {qualidade}</span>}
          <button type="button" aria-pressed={comCamera} onClick={(e) => { setComCamera((c) => !c); e.currentTarget.blur(); }} className={`${BOTAO} aria-pressed:bg-laranja aria-pressed:text-(--color-base)`}>{CAMERA[comCamera ? camera : "ESPERANDO"]}</button>
          <button type="button" disabled={!comCamera} aria-pressed={comCamera && comAlto} onClick={(e) => { setComAlto((c) => !c); e.currentTarget.blur(); }} className={`${BOTAO} aria-pressed:bg-laranja aria-pressed:text-(--color-base) disabled:opacity-50`}>Visão de cima</button>
          <button type="button" aria-pressed={clipes.ligados} onClick={(e) => { clipes.alternar(); e.currentTarget.blur(); }} className={`${BOTAO} aria-pressed:bg-laranja aria-pressed:text-(--color-base)`}>{clipes.ligados ? `Clipes salvos: ${clipes.salvos}` : "Gravar clipes"}</button>
          {clipes.ligados && <button type="button" onClick={(e) => { clipes.salvarAgora(); e.currentTarget.blur(); }} className={BOTAO}>Salvar os últimos 30 s (C)</button>}
          {clipes.aviso && <span role="status" className="px-3 font-semibold whitespace-nowrap">{clipes.aviso}</span>}
          <button type="button" onClick={capturar} className={BOTAO}>{stream ? "Trocar a janela" : "Escolher a janela do jogo"}</button>
        </>}
      />
    );
  }
  return <Preparo ponte={ponte} erro={erro} capturar={capturar} />;
}

/** Tamanho e quadros por segundo que chegam à TV, para quem ajusta o CS2 ver o efeito. */
function useQualidade(video: React.RefObject<HTMLVideoElement | null>, medir: (texto: string) => void) {
  useEffect(() => {
    let antes: { quadros: number; em: number } | null = null;
    const id = setInterval(() => {
      const v = video.current;
      if (!v?.videoWidth) return;
      const agora = { quadros: v.getVideoPlaybackQuality().totalVideoFrames, em: performance.now() };
      if (antes) medir(`${v.videoWidth}×${v.videoHeight}, ${Math.max(0, Math.round((agora.quadros - antes.quadros) * 1000 / (agora.em - antes.em)))} fps`);
      antes = agora;
    }, 2000);
    return () => clearInterval(id);
  }, [video, medir]);
}

function Filme({ stream, medir }: { stream: MediaStream; medir: (texto: string) => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  useQualidade(ref, medir);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay muted playsInline className="filme" />;
}

function Preparo({ ponte, erro, capturar }: { ponte: SituacaoDaPonte; erro: string | null; capturar: () => void }) {
  const pronta = ponte === "RECEBENDO";
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:py-12">
      <header className="space-y-4">
        <Marca versao="horizontal" className="h-14" />
        <h1 className="titulo text-4xl sm:text-5xl">Transmitir a partida</h1>
        <p className="text-lg text-secondary">Abra esta página no PC espectador, pelo Chrome ou pelo Edge. O telão entra sozinho no veto, no intervalo e no fim.</p>
      </header>
      <ol className="space-y-4">
        <Passo numero={1} titulo="Ligar os dados do jogo">
          <p>Baixe e abra o programa. Ele prepara o CS2 e precisa ficar aberto. Se o Windows avisar que o arquivo é desconhecido, clique em Mais informações e em Executar assim mesmo.</p>
          <a href="/transmissao/3664-transmissao.bat" download className="botao"><DownloadSimple size={22} weight="bold" aria-hidden />Baixar o programa</a>
          <p role="status" className="flex items-start gap-2 font-semibold text-primary">
            {pronta ? <CheckCircle size={24} weight="fill" className="shrink-0 text-laranja" aria-hidden /> : <CircleNotch size={24} weight="bold" className="shrink-0 motion-safe:animate-spin" aria-hidden />}
            {AVISOS[ponte]}
          </p>
        </Passo>
        <Passo numero={2} titulo="Entrar como espectador">
          <p>No CS2, em Vídeo, use Tela cheia em janela. Entre no servidor com a conta espectadora e digite no console:</p>
          <p><code className="rounded-componente bg-base px-3 py-2 text-lg font-bold text-primary select-all">exec 3664_transmissao</code></p>
          <p>Para a câmera trocar de jogador sozinha, baixe e abra também este programa. O CS2 pode ficar atrás de outras janelas, mas não minimizado. Se você apertar uma tecla de 1 a 0, a câmera espera 10 segundos.</p>
          <a href="/transmissao/3664-camera.bat" download className="botao"><DownloadSimple size={22} weight="bold" aria-hidden />Baixar a câmera automática</a>
        </Passo>
        <Passo numero={3} titulo="Mostrar na TV">
          <p>Com a TV como segunda tela, arraste esta janela para ela. Clique no botão, escolha a janela do Counter-Strike 2, e aperte F para tela cheia.</p>
          <p>A imagem na TV tem a qualidade do CS2 deste computador. Use a resolução da TV e confira o número em Vídeo, no rodapé: perto de 60 fps está bom.</p>
          <p>O som sai do próprio CS2. Para ouvir na TV, escolha a TV como dispositivo de áudio nas configurações do jogo.</p>
          <p>Para guardar as melhores jogadas neste computador, clique em Gravar clipes, no rodapé da transmissão, e escolha uma pasta.</p>
          <button type="button" onClick={capturar} className="botao-principal"><MonitorPlay size={24} weight="bold" aria-hidden />Escolher a janela do jogo</button>
          {erro && <p role="alert" className="font-semibold text-defeat">{erro}</p>}
          {!pronta && <p>Sem o passo 1, a TV mostra o vídeo só com o placar do site.</p>}
        </Passo>
      </ol>
      <p className="flex flex-wrap gap-3">
        <Link href="/lan/transmissao/demo" className="botao">Ver a simulação</Link>
        <Link href="/lan/telao" className="botao">Abrir só o telão</Link>
      </p>
    </main>
  );
}

function Passo({ numero, titulo, children }: { numero: number; titulo: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-4 rounded-card border border-border bg-surface p-5">
      <span aria-hidden className="titulo text-4xl text-laranja">{numero}</span>
      <div className="min-w-0 space-y-3 text-secondary">
        <h2 className="text-xl font-bold text-primary">{titulo}</h2>
        {children}
      </div>
    </li>
  );
}
