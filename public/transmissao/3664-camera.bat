@echo off
title 3664 - Camera automatica
set "ARQUIVO_CAMERA=%~f0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:ARQUIVO_CAMERA); Invoke-Expression $t.Substring($t.LastIndexOf('#INICIO' + '#'))"
echo.
pause
exit /b
#INICIO#
# Aperta no CS2 a tecla do jogador que a pagina de transmissao escolheu, como faria quem filma.
# Primeiro escreve a ordem no 3664_alvo.cfg, que o proprio CS2 le cinco vezes por segundo: nenhuma janela se mexe.
# Se o CS2 nao obedece, a pagina pede a tecla. So aperta de 0 a 9, F9 e F10, e so no CS2. Com outra janela na frente,
# passa o teclado ao CS2 por um instante e devolve. A F9 executa o 3664_alto.cfg (visao de cima) e a F10 religa a leitura.
# So escreve esses dois arquivos. Sem acentos de proposito.
$ErrorActionPreference = 'Stop'
$porta = 3665
$origens = '^(https://cs-webserver[a-z0-9-]*\.vercel\.app|http://localhost:\d+)$'

Add-Type -Namespace Lan -Name Janela -MemberDefinition @'
[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr janela, out uint processo);
[DllImport("user32.dll")] public static extern void keybd_event(byte tecla, byte codigo, uint acao, UIntPtr extra);
[DllImport("user32.dll")] public static extern void mouse_event(uint acao, int x, int y, uint dados, UIntPtr extra);
[DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr janela);
[DllImport("user32.dll")] public static extern bool IsIconic(IntPtr janela);
[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr janela, int modo);
[DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr janela, IntPtr depois, int x, int y, int l, int a, uint opcoes);
[DllImport("user32.dll", EntryPoint = "GetWindowLong")] public static extern int Estilo(IntPtr janela, int indice);
[DllImport("user32.dll")] public static extern bool GetCursorPos(out long ponto);
[DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
'@

function Achar-JanelaCs2 {
  $p = Get-Process cs2 -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } | Select-Object -First 1
  if ($p) { return $p.MainWindowHandle }
  return [IntPtr]::Zero
}

function Trazer([IntPtr]$janela) {
  for ($i = 0; $i -lt 5; $i++) {
    # O Windows so deixa trocar a janela da frente quem acabou de mexer no teclado ou no mouse. Este movimento e de zero pixel.
    [Lan.Janela]::mouse_event(1, 0, 0, 0, [UIntPtr]::Zero)
    [void][Lan.Janela]::SetForegroundWindow($janela)
    Start-Sleep -Milliseconds 20
    if ([Lan.Janela]::GetForegroundWindow() -eq $janela) { return $true }
  }
  return $false
}

# Aperta a tecla no CS2 mesmo com outra janela na frente. Falso quando o CS2 nao esta aberto ou o Windows nao deixou.
function Apertar-NoCs2([int]$tecla, [int]$codigo) {
  $cs2 = Achar-JanelaCs2
  if ($cs2 -eq [IntPtr]::Zero) { return $false }
  $antes = [Lan.Janela]::GetForegroundWindow()
  if ($antes -eq $cs2) { Apertar $tecla $codigo; return $true }
  [long]$ponto = 0
  [void][Lan.Janela]::GetCursorPos([ref]$ponto)
  $xy = [BitConverter]::GetBytes($ponto)
  # A janela que estava na frente fica por cima durante a troca, para o jogo nao piscar na tela.
  $prender = $antes -ne [IntPtr]::Zero -and -not ([Lan.Janela]::Estilo($antes, -20) -band 8)
  if ($prender) { [void][Lan.Janela]::SetWindowPos($antes, [IntPtr](-1), 0, 0, 0, 0, 19) }
  try {
    # Minimizado, o CS2 nao desenha e o video para. Ele volta a abrir, atras das outras janelas.
    if ([Lan.Janela]::IsIconic($cs2)) { [void][Lan.Janela]::ShowWindow($cs2, 4); Start-Sleep -Milliseconds 300 }
    $foi = Trazer $cs2
    if ($foi) {
      Start-Sleep -Milliseconds 80
      # Quem clicou em outra janela nesse meio tempo nao recebe a tecla.
      $foi = [Lan.Janela]::GetForegroundWindow() -eq $cs2
      if ($foi) { Apertar $tecla $codigo; Start-Sleep -Milliseconds 40 }
    }
    return $foi
  } finally {
    if ($antes -ne [IntPtr]::Zero -and [Lan.Janela]::GetForegroundWindow() -eq $cs2) { [void](Trazer $antes) }
    if ($prender) { [void][Lan.Janela]::SetWindowPos($antes, [IntPtr](-2), 0, 0, 0, 0, 19) }
    [void][Lan.Janela]::SetCursorPos([BitConverter]::ToInt32($xy, 0), [BitConverter]::ToInt32($xy, 4))
  }
}

function Apertar([int]$tecla, [int]$codigo) {
  [Lan.Janela]::keybd_event($tecla, $codigo, 0, [UIntPtr]::Zero)
  Start-Sleep -Milliseconds 40
  [Lan.Janela]::keybd_event($tecla, $codigo, 2, [UIntPtr]::Zero)
}

# O jogo pode estar lendo o arquivo neste instante.
function Escrever([string]$nome, [string]$texto) {
  for ($i = 0; $i -lt 10; $i++) {
    try { [IO.File]::WriteAllText((Join-Path $pasta $nome), $texto); return $true } catch { Start-Sleep -Milliseconds 15 }
  }
  return $false
}

function Achar-PastaCfg {
  if ($env:CFG_3664) { return $env:CFG_3664 }
  $steam = (Get-ItemProperty 'HKCU:\Software\Valve\Steam' -ErrorAction SilentlyContinue).SteamPath
  if (-not $steam) { return $null }
  $bibliotecas = @($steam)
  $vdf = Join-Path $steam 'steamapps/libraryfolders.vdf'
  if (Test-Path -LiteralPath $vdf) {
    $bibliotecas += [regex]::Matches([IO.File]::ReadAllText($vdf), '"path"\s+"([^"]+)"') | ForEach-Object { $_.Groups[1].Value.Replace('\\', '\') }
  }
  foreach ($b in $bibliotecas) {
    $cfg = Join-Path $b 'steamapps/common/Counter-Strike Global Offensive/game/csgo/cfg'
    if (Test-Path -LiteralPath $cfg) { return $cfg }
  }
  return $null
}

function Responder($contexto, [int]$codigo, [string]$texto) {
  $r = $contexto.Response
  $r.StatusCode = $codigo
  $origem = $contexto.Request.Headers['Origin']
  if ($origem -and $origem -match $origens) {
    $r.Headers.Add('Access-Control-Allow-Origin', $origem)
    $r.Headers.Add('Access-Control-Allow-Private-Network', 'true')
    $r.Headers.Add('Vary', 'Origin')
  }
  $corpo = [Text.Encoding]::ASCII.GetBytes($texto)
  $r.ContentType = 'text/plain'
  $r.ContentLength64 = $corpo.Length
  if ($corpo.Length) { $r.OutputStream.Write($corpo, 0, $corpo.Length) }
  $r.Close()
}

Write-Host ''
Write-Host '  3664 do Abacaxi - camera automatica' -ForegroundColor Yellow
Write-Host ''
$ouvinte = New-Object System.Net.HttpListener
$ouvinte.Prefixes.Add("http://localhost:$porta/")
try { $ouvinte.Start() } catch {
  Write-Host "  Nao consegui abrir a porta $porta. A camera ja deve estar aberta em outra janela." -ForegroundColor Red
  return
}
Write-Host '  [ok] Camera ligada. O CS2 pode ficar atras de outras janelas, mas nao minimize.' -ForegroundColor Green
Write-Host '  Para filmar na mao, use as teclas de 1 a 0: a camera espera 10 segundos.'
Write-Host '  Para desligar, feche esta janela.'

$pasta = Achar-PastaCfg
if (-not $pasta) { Write-Host '  [!] Nao achei a pasta do CS2. A camera so vai trocar de jogador, sem a visao de cima, e o video pode travar nas trocas.' -ForegroundColor Yellow }

try {
  $limparEm = $null
  if ($pasta) { [void](Escrever '3664_alvo.cfg' '') }
  $tarefa = $ouvinte.GetContextAsync()
  while ($ouvinte.IsListening) {
    $chegou = $tarefa.Wait($(if ($limparEm) { 50 } else { 1000 }))
    # A ordem vale por meio segundo. Depois disso, quem filma manda na camera.
    if ($limparEm -and [DateTime]::UtcNow -ge $limparEm) { if (Escrever '3664_alvo.cfg' '') { $limparEm = $null } }
    if (-not $chegou) { continue }
    $contexto = $tarefa.Result
    $tarefa = $ouvinte.GetContextAsync()
    try {
      $pedido = $contexto.Request
      $origem = $pedido.Headers['Origin']
      # So a pagina da transmissao pode mexer no teclado.
      if (-not $origem -or $origem -notmatch $origens) { Responder $contexto 403 ''; continue }
      if ($pedido.HttpMethod -eq 'OPTIONS') { Responder $contexto 204 ''; continue }
      if ($pedido.HttpMethod -ne 'POST' -or $pedido.Url.AbsolutePath -notmatch '^/(religar|(arquivo/)?(tecla/[0-9]|alto(/-?[0-9]{1,5}){5}))$') { Responder $contexto 404 ''; continue }
      $partes = $pedido.Url.AbsolutePath.Trim('/').Split('/')
      $porArquivo = $partes[0] -eq 'arquivo'
      if ($porArquivo) {
        if (-not $pasta) { Responder $contexto 404 ''; continue }
        $partes = @($partes[1..($partes.Length - 1)])
        $ordem = if ($partes[0] -eq 'alto') { "spec_mode 4`nspec_goto $($partes[1..5] -join ' ')`n" } else { "slot$(if ($partes[1] -eq '0') { 10 } else { $partes[1] })`n" }
        # Minimizado, o CS2 nao desenha e o video para. Ele volta a abrir, atras das outras janelas.
        $cs2 = Achar-JanelaCs2
        if ($cs2 -ne [IntPtr]::Zero -and [Lan.Janela]::IsIconic($cs2)) { [void][Lan.Janela]::ShowWindow($cs2, 4) }
        $foi = $cs2 -ne [IntPtr]::Zero -and (Escrever '3664_alvo.cfg' $ordem)
        $limparEm = [DateTime]::UtcNow.AddMilliseconds(500)
      } elseif ($partes[0] -eq 'religar') {
        $foi = Apertar-NoCs2 121 68
      } elseif ($partes[0] -eq 'tecla') {
        $numero = [int]$partes[1]
        $codigo = if ($numero -eq 0) { 11 } else { $numero + 1 }
        $foi = Apertar-NoCs2 (48 + $numero) $codigo
      } elseif ($pasta) {
        [void](Escrever '3664_alto.cfg' "spec_mode 4`nspec_goto $($partes[1..5] -join ' ')`n")
        $foi = Apertar-NoCs2 120 67
      } else { $foi = $true }
      Responder $contexto 200 $(if ($foi) { 'ok' } else { 'sem-foco' })
    } catch { try { $contexto.Response.Abort() } catch { } }
  }
} finally { $ouvinte.Close() }
