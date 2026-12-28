@echo off
title 3664 - Transmissao da LAN
set "ARQUIVO_3664=%~f0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:ARQUIVO_3664); Invoke-Expression $t.Substring($t.LastIndexOf('#INICIO' + '#'))"
echo.
pause
exit /b
#INICIO#
# Liga os dados do CS2 a pagina de transmissao. So atende este computador (localhost), nao precisa de administrador
# e escreve apenas sete arquivos .cfg na pasta do CS2. Sem acentos de proposito: o console antigo do Windows os estraga.
$ErrorActionPreference = 'Stop'
$porta = 3664
$pagina = 'https://cs-webserver.vercel.app/lan/transmissao'
$origens = '^(https://cs-webserver[a-z0-9-]*\.vercel\.app|http://localhost:\d+)$'

$cfgDados = @"
"3664 Transmissao"
{
  "uri" "http://localhost:$porta/"
  "timeout" "5.0"
  "buffer" "0.1"
  "throttle" "0.1"
  "heartbeat" "5.0"
  "data"
  {
    "provider" "1"
    "map" "1"
    "map_round_wins" "1"
    "round" "1"
    "player_id" "1"
    "player_state" "1"
    "phase_countdowns" "1"
    "bomb" "1"
    "allplayers_id" "1"
    "allplayers_state" "1"
    "allplayers_match_stats" "1"
    "allplayers_weapons" "1"
    "allplayers_position" "1"
  }
}
"@
$cfgCamera = @"
// Camera da transmissao. No console do CS2: exec 3664_transmissao
// Para voltar ao normal: exec 3664_normal
spec_show_xray 1
cl_draw_only_deathnotices 1
cl_drawhud_force_radar 1
engine_no_focus_sleep 0
snd_mute_losefocus 0
bind "F9" "exec 3664_alto"
bind "F10" "exec_async 3664_laco"
exec_async 3664_laco
echo "3664: visual da transmissao ligado"
"@
$cfgNormal = @"
// Desfaz o 3664_transmissao.cfg
cl_draw_only_deathnotices 0
cl_drawhud_force_radar 0
snd_mute_losefocus 1
unbind "F9"
unbind "F10"
echo "3664: HUD do jogo de volta"
"@

# O CS2 le o 3664_alvo.cfg cinco vezes por segundo, por doze horas. E por ele que a camera troca de jogador sem mexer em janelas.
# O laco abre um bloco de cinco minutos por vez, porque um arquivo so para tudo teria centenas de milhares de linhas.
$cfgBloco = "exec 3664_alvo`nsleep 200`n" * 1500
$cfgLaco = "exec_async 3664_bloco`nsleep 300000`n" * 144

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

function Responder($contexto, [int]$codigo, [byte[]]$corpo) {
  $r = $contexto.Response
  $r.StatusCode = $codigo
  $origem = $contexto.Request.Headers['Origin']
  if ($origem -and $origem -match $origens) {
    $r.Headers.Add('Access-Control-Allow-Origin', $origem)
    $r.Headers.Add('Access-Control-Allow-Private-Network', 'true')
    $r.Headers.Add('Vary', 'Origin')
  }
  $r.Headers.Add('Cache-Control', 'no-store')
  $r.ContentType = 'application/json; charset=utf-8'
  $r.ContentLength64 = $corpo.Length
  if ($corpo.Length) { $r.OutputStream.Write($corpo, 0, $corpo.Length) }
  $r.Close()
}

Write-Host ''
Write-Host '  3664 do Abacaxi - transmissao da LAN' -ForegroundColor Yellow
Write-Host ''

$ouvinte = New-Object System.Net.HttpListener
$ouvinte.Prefixes.Add("http://localhost:$porta/")
try { $ouvinte.Start() } catch {
  Write-Host "  Nao consegui abrir a porta $porta. Este programa ja deve estar aberto em outra janela." -ForegroundColor Red
  Write-Host "  Detalhe: $($_.Exception.Message)"
  return
}

try {
  $pasta = Achar-PastaCfg
  if ($pasta) {
    $arquivos = @{ 'gamestate_integration_3664.cfg' = $cfgDados; '3664_transmissao.cfg' = $cfgCamera; '3664_normal.cfg' = $cfgNormal; '3664_alto.cfg' = '// O 3664-camera.bat escreve aqui a posicao da visao de cima.'; '3664_alvo.cfg' = ''; '3664_bloco.cfg' = $cfgBloco; '3664_laco.cfg' = $cfgLaco }
    foreach ($nome in $arquivos.Keys) { [IO.File]::WriteAllText((Join-Path $pasta $nome), $arquivos[$nome], (New-Object Text.UTF8Encoding $false)) }
    Write-Host "  [ok] CS2 preparado em $pasta" -ForegroundColor Green
  } else {
    Write-Host '  [!] Nao achei o CS2 neste computador. Instale o jogo pela Steam e abra este programa de novo.' -ForegroundColor Red
  }
  if (Get-Process cs2 -ErrorAction SilentlyContinue) {
    Write-Host '  [!] O CS2 esta aberto. Se os dados nao chegarem, feche e abra o jogo de novo.' -ForegroundColor Yellow
  }

  if (-not $env:SEM_NAVEGADOR_3664) {
    $abriu = $false
    foreach ($navegador in 'chrome', 'msedge') {
      try { Start-Process $navegador $pagina; $abriu = $true; break } catch { }
    }
    if (-not $abriu) { Write-Host "  Abra no Chrome ou no Edge: $pagina" }
  }
  Write-Host '  [ok] Programa ligado. Deixe esta janela aberta ate o fim da LAN.' -ForegroundColor Green
  Write-Host '  Esperando o CS2...'

  $utf8 = New-Object Text.UTF8Encoding $false
  $dados = $utf8.GetBytes('null')
  $chegada = $null
  $recebendo = $false
  $tarefa = $ouvinte.GetContextAsync()
  while ($ouvinte.IsListening) {
    $chegou = $tarefa.Wait(1000)
    $calado = $null -eq $chegada -or ([DateTime]::UtcNow - $chegada).TotalSeconds -gt 15
    if ($recebendo -and $calado) { $recebendo = $false; Write-Host "  $(Get-Date -Format HH:mm:ss)  O CS2 parou de enviar dados." -ForegroundColor Yellow }
    if (-not $chegou) { continue }
    $contexto = $tarefa.Result
    $tarefa = $ouvinte.GetContextAsync()
    # Um pedido com defeito nao pode derrubar a transmissao.
    try {
      $pedido = $contexto.Request
      if ($pedido.HttpMethod -eq 'POST') {
        # O navegador sempre manda Origin em POST; o CS2 nunca. Assim nenhum site consegue inventar dados.
        if ($pedido.Headers['Origin']) { Responder $contexto 403 @(); continue }
        $memoria = New-Object IO.MemoryStream
        $pedido.InputStream.CopyTo($memoria)
        $corpo = $memoria.ToArray()
        if ($corpo.Length) { $dados = $corpo; $chegada = [DateTime]::UtcNow }
        Responder $contexto 200 @()
        if (-not $recebendo) { $recebendo = $true; Write-Host "  $(Get-Date -Format HH:mm:ss)  Recebendo os dados do CS2." -ForegroundColor Green }
      } elseif ($pedido.HttpMethod -eq 'OPTIONS') {
        Responder $contexto 204 @()
      } else {
        $idade = -1
        if ($chegada) { $idade = [int]([DateTime]::UtcNow - $chegada).TotalMilliseconds }
        Responder $contexto 200 ($utf8.GetBytes('{"idadeMs":' + $idade + ',"dados":') + $dados + $utf8.GetBytes('}'))
      }
    } catch { try { $contexto.Response.Abort() } catch { } }
  }
} catch {
  Write-Host "  O programa parou: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host '  Abra de novo. Enquanto isso, a TV continua com o video e o placar do site.'
} finally { $ouvinte.Close() }
