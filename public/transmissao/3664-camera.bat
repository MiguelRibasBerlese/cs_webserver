@echo off
title 3664 - Camera automatica
set "ARQUIVO_CAMERA=%~f0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:ARQUIVO_CAMERA); Invoke-Expression $t.Substring($t.LastIndexOf('#INICIO' + '#'))"
echo.
pause
exit /b
#INICIO#
# Aperta no CS2 a tecla do jogador que a pagina de transmissao escolheu, como faria quem filma.
# So aperta de 0 a 9 e so com o CS2 em primeiro plano. Nao le nem altera o jogo. Sem acentos de proposito.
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

function Apertar([int]$numero) {
  $codigo = if ($numero -eq 0) { 11 } else { $numero + 1 }
  [Lan.Janela]::keybd_event(48 + $numero, $codigo, 0, [UIntPtr]::Zero)
  Start-Sleep -Milliseconds 40
  [Lan.Janela]::keybd_event(48 + $numero, $codigo, 2, [UIntPtr]::Zero)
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
      if ($pedido.HttpMethod -ne 'POST' -or $pedido.Url.AbsolutePath -notmatch '^/tecla/([0-9])$') { Responder $contexto 404 ''; continue }
      $numero = [int]$Matches[1]
      if (Testar-Cs2NaFrente) { Apertar $numero; Responder $contexto 200 'ok' } else { Responder $contexto 200 'sem-foco' }
    } catch { try { $contexto.Response.Abort() } catch { } }
  }
} finally { $ouvinte.Close() }
