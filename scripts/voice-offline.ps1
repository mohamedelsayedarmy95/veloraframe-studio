# Speaks each line of a JSON list with an installed Windows voice, fully offline.
# Writes <id>.wav and <id>.words.json (word boundaries reported by the voice itself).
param([string]$Lines, [string]$Out, [string]$Voice, [double]$Rate = 1.0)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
[void][Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Wait-Operation($op, [Type]$type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); [void]$t.Wait(-1); $t.Result }

$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$found = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.DisplayName -like "*$Voice*" -or $_.Language -like "$Voice*" } | Select-Object -First 1
if (-not $found) { throw "No installed voice matches '$Voice'." }
$synth.Voice = $found
$synth.Options.IncludeWordBoundaryMetadata = $true
$synth.Options.SpeakingRate = $Rate
$items = [IO.File]::ReadAllText($Lines, [Text.Encoding]::UTF8) | ConvertFrom-Json
foreach ($item in $items) {
  $stream = Wait-Operation ($synth.SynthesizeTextToStreamAsync($item.text)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
  $reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))
  [void](Wait-Operation ($reader.LoadAsync([uint32]$stream.Size)) ([uint32]))
  $bytes = New-Object byte[] ([int]$stream.Size)
  $reader.ReadBytes($bytes)
  [IO.File]::WriteAllBytes((Join-Path $Out "$($item.id).wav"), $bytes)
  $cues = foreach ($track in $stream.TimedMetadataTracks) {
    if ($track.Id -eq 'SpeechWord') { foreach ($c in $track.Cues) { [pscustomobject]@{ text = $c.Text; start = $c.StartTime.TotalSeconds; from = $c.StartPositionInInput; to = $c.EndPositionInInput } } }
  }
  [IO.File]::WriteAllText((Join-Path $Out "$($item.id).words.json"), (ConvertTo-Json @($cues) -Compress), (New-Object Text.UTF8Encoding($false)))
}
Write-Output $found.DisplayName
