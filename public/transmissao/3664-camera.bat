@echo off
title 3664 - Camera automatica
set "ARQUIVO_CAMERA=%~f0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:ARQUIVO_CAMERA); Invoke-Expression $t.Substring($t.LastIndexOf('#INICIO' + '#'))"
echo.
pause
exit /b
#INICIO#
# Aperta no CS2 a tecla do jogador que a pagina de transmissao escolheu, como faria quem filma.
# So aperta de 0 a 9 e F9, e so com o CS2 em primeiro plano. A F9 executa o 3664_alto.cfg, o unico arquivo
# que ele escreve, com a posicao da visao de cima. Sem acentos de proposito.
$ErrorActionPreference = 'Stop'
$porta = 3665
$origens = '^(https://cs-webserver[a-z0-9-]*\.vercel\.app|http://localhost:\d+)$'

Add-Type -Namespace Lan -Name Janela -MemberDefinition @'
[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr janela, out uint processo);
[DllImport("user32.dll")] public static extern void keybd_event(byte tecla, byte codigo, uint acao, UIntPtr extra);
'@

function Testar-Cs2NaFrente {
  [uint32]$id = 0
  [void][Lan.Janela]::GetWindowThreadProcessId([Lan.Janela]::GetForegroundWindow(), [ref]$id)
  $p = Get-Process -Id $id -ErrorAction SilentlyContinue
  return ($null -ne $p -and $p.ProcessName -eq 'cs2')
}

function Apertar([int]$tecla, [int]$codigo) {
  [Lan.Janela]::keybd_event($tecla, $codigo, 0, [UIntPtr]::Zero)
  Start-Sleep -Milliseconds 40
  [Lan.Janela]::keybd_event($tecla, $codigo, 2, [UIntPtr]::Zero)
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
Write-Host '  [ok] Camera ligada. Clique no CS2 e deixe ele na frente.' -ForegroundColor Green
Write-Host '  Para filmar na mao, use as teclas de 1 a 0: a camera espera 10 segundos.'
Write-Host '  Para desligar, feche esta janela.'

$pasta = Achar-PastaCfg
if (-not $pasta) { Write-Host '  [!] Nao achei a pasta do CS2. A camera so vai trocar de jogador, sem a visao de cima.' -ForegroundColor Yellow }

try {
  $tarefa = $ouvinte.GetContextAsync()
  while ($ouvinte.IsListening) {
    if (-not $tarefa.Wait(1000)) { continue }
    $contexto = $tarefa.Result
    $tarefa = $ouvinte.GetContextAsync()
    try {
      $pedido = $contexto.Request
      $origem = $pedido.Headers['Origin']
      # So a pagina da transmissao pode mexer no teclado.
      if (-not $origem -or $origem -notmatch $origens) { Responder $contexto 403 ''; continue }
      if ($pedido.HttpMethod -eq 'OPTIONS') { Responder $contexto 204 ''; continue }
      if ($pedido.HttpMethod -ne 'POST' -or $pedido.Url.AbsolutePath -notmatch '^/(tecla/[0-9]|alto(/-?[0-9]{1,5}){5})$') { Responder $contexto 404 ''; continue }
      $partes = $pedido.Url.AbsolutePath.Trim('/').Split('/')
      if (-not (Testar-Cs2NaFrente)) { Responder $contexto 200 'sem-foco'; continue }
      if ($partes[0] -eq 'tecla') {
        $numero = [int]$partes[1]
        $codigo = if ($numero -eq 0) { 11 } else { $numero + 1 }
        Apertar (48 + $numero) $codigo
      } elseif ($pasta) {
        [IO.File]::WriteAllText((Join-Path $pasta '3664_alto.cfg'), "spec_mode 4`nspec_goto $($partes[1..5] -join ' ')`n")
        Apertar 120 67
      }
      Responder $contexto 200 'ok'
    } catch { try { $contexto.Response.Abort() } catch { } }
  }
} finally { $ouvinte.Close() }
