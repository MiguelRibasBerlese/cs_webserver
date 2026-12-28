"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { LeituraDoJogo } from "@/aplicacao/lan/gsi";
import { criarOlheiro, DURACAO_MAXIMA_MS, nomeDoArquivo, SEM_KILL_MS, type Lance } from "@/aplicacao/lan/lances";
import type { JogoNaTela } from "@/aplicacao/lan/leitor";
import { criarFita } from "@/aplicacao/lan/mp4";

/** H.264 abre no WhatsApp, no Instagram e no Windows, e quase toda placa de vídeo grava sem pesar no jogo. */
const FORMATOS = ["video/mp4;codecs=avc1.640034", "video/mp4;codecs=avc1.64002a", "video/mp4;codecs=avc1"];
const TAXA = 12_000_000;
const GUARDAR_MS = DURACAO_MAXIMA_MS + SEM_KILL_MS + 15_000;
const NA_MAO_MS = 30_000;
/** O vídeo do fim da jogada chega um pouco depois dela. Passado esse tempo, salva o que houver. */
const ESPERA_MAXIMA_MS = 8000;

type OpcoesDeGravacao = MediaRecorderOptions & { videoKeyFrameIntervalDuration?: number };
type JanelaComPastas = Window & { showDirectoryPicker?: (o: { id: string; mode: "readwrite"; startIn: "videos" }) => Promise<FileSystemDirectoryHandle> };

interface Gravacao { fita: ReturnType<typeof criarFita>; comecouEm: number }
export interface Clipes { ligados: boolean; salvos: number; aviso: string | null; alternar: () => void; salvarAgora: () => void }

/** Guarda os últimos segundos do vídeo na memória e salva as melhores jogadas na pasta escolhida. Desligado, não grava nada. */
export function useClipes(stream: MediaStream | null, jogo: LeituraDoJogo<JogoNaTela>): Clipes {
  const [pasta, setPasta] = useState<FileSystemDirectoryHandle | null>(null);
  const [salvos, setSalvos] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const gravacao = useRef<Gravacao | null>(null);
  const olheiro = useRef<ReturnType<typeof criarOlheiro> | null>(null);
  const roundAtual = useRef(0);

  const alternar = useCallback(async () => {
    if (pasta) return setPasta(null);
    setAviso(null);
    const { showDirectoryPicker } = window as JanelaComPastas;
    if (!showDirectoryPicker || !FORMATOS.some((f) => MediaRecorder.isTypeSupported(f))) return setAviso("Este navegador não grava clipes. Use o Chrome ou o Edge atualizado.");
    try { setPasta(await showDirectoryPicker.call(window, { id: "clipes", mode: "readwrite", startIn: "videos" })); }
    catch (e) { if (!(e instanceof DOMException && e.name === "AbortError")) setAviso("Não consegui abrir a pasta. Escolha outra."); }
  }, [pasta]);

  useEffect(() => {
    const original = stream?.getVideoTracks()[0];
    if (!pasta || !original) return;
    let vivo = true;
    let gravador: MediaRecorder | null = null;
    let nova: ReturnType<typeof setTimeout> | undefined;
    // Cópia em até 1080p: a TV continua com a imagem cheia.
    const faixa = original.clone();
    const gravar = () => {
      if (!vivo || faixa.readyState === "ended") return;
      const minha: Gravacao = { fita: criarFita(GUARDAR_MS), comecouEm: Date.now() };
      const opcoes: OpcoesDeGravacao = { mimeType: FORMATOS.find((f) => MediaRecorder.isTypeSupported(f)), videoBitsPerSecond: TAXA, videoKeyFrameIntervalDuration: 1000 };
      let fila = Promise.resolve();
      const falhar = () => { if (vivo) setAviso("A gravação dos clipes falhou. Tentando de novo."); };
      try {
        gravador = new MediaRecorder(new MediaStream([faixa]), opcoes);
        gravador.ondataavailable = (e) => { fila = fila.then(async () => minha.fita.receber(new Uint8Array(await e.data.arrayBuffer()))).catch(falhar); };
        gravador.onerror = falhar;
        gravador.onstart = () => { minha.comecouEm = Date.now(); gravacao.current = minha; };
        // Para sozinho quando o vídeo muda de tamanho, por exemplo.
        gravador.onstop = () => { if (vivo) nova = setTimeout(gravar, 1000); };
        gravador.start(1000);
      } catch { falhar(); nova = setTimeout(gravar, 5000); }
    };
    void faixa.applyConstraints({ width: { max: 1920 }, height: { max: 1080 }, frameRate: { max: 60 } }).catch(() => {}).then(gravar);
    return () => {
      vivo = false;
      clearTimeout(nova);
      if (gravador?.state === "recording") gravador.stop();
      faixa.stop();
      gravacao.current = null;
    };
  }, [stream, pasta]);

  const salvar = useCallback(async (lance: Lance) => {
    const g = gravacao.current;
    if (!pasta || !g) return;
    const [de, ate] = [lance.inicio - g.comecouEm, lance.fim - g.comecouEm];
    const desiste = lance.fim + ESPERA_MAXIMA_MS;
    while (g.fita.ate() < ate && Date.now() < desiste) await new Promise((r) => setTimeout(r, 250));
    const video = g.fita.cortar(de, ate);
    if (!video) return setAviso("O vídeo dessa jogada não estava guardado.");
    try {
      const arquivo = await (await pasta.getFileHandle(nomeDoArquivo(lance), { create: true })).createWritable();
      await arquivo.write(video);
      await arquivo.close();
      setSalvos((n) => n + 1);
      setAviso(null);
    } catch { setAviso("Não consegui salvar o clipe. Veja o espaço no disco e a pasta escolhida."); }
  }, [pasta]);

  useEffect(() => {
    if (!pasta) { olheiro.current = null; return; }
    olheiro.current ??= criarOlheiro();
    roundAtual.current = jogo?.round ?? 0;
    for (const lance of olheiro.current(jogo, Date.now())) void salvar(lance);
  }, [jogo, pasta, salvar]);

  const salvarAgora = useCallback(() => {
    const fim = Date.now();
    void salvar({ jogada: "salvo-na-hora", nome: "", round: roundAtual.current, inicio: fim - NA_MAO_MS, fim });
  }, [salvar]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (!e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat && e.key.toLowerCase() === "c") salvarAgora(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [salvarAgora]);

  return { ligados: pasta !== null, salvos, aviso, alternar, salvarAgora };
}
