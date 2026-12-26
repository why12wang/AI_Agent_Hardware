$src='U:\AI_Agent_Hardware\boards\boardA-stm32f103\eprj3\pcb\PCB1.epcb2'
$lines=[System.IO.File]::ReadAllLines($src)
function Get-Payload($line){ $i=$line.IndexOf('||'); $line.Substring($i+2).TrimEnd('|') }
# 先看一个 PAD 与 VIA 记录的字段
foreach($ln in $lines){
  if($ln.StartsWith('{"type":"PAD"') -and -not $script:padShown){ Write-Output ('PAD SAMPLE: ' + $ln.Substring(0,[Math]::Min(420,$ln.Length))); $script:padShown=$true }
  if($ln.StartsWith('{"type":"VIA"') -and -not $script:viaShown){ Write-Output ('VIA SAMPLE: ' + $ln.Substring(0,[Math]::Min(420,$ln.Length))); $script:viaShown=$true }
  if($script:padShown -and $script:viaShown){ break }
}
# 解析 PAD（全局 PAD 记录，坐标为绝对）
$pads=@()
foreach($ln in $lines){
  if($ln.StartsWith('{"type":"PAD"')){
    try {
      $pl=Get-Payload $ln | ConvertFrom-Json
      $props=@($pl.PSObject.Properties.Name)
      $x=$null;$y=$null
      foreach($k in @('x','X','posX','startX')){ if($props -contains $k){ $x=[double]$pl.$k; break } }
      foreach($k in @('y','Y','posY','startY')){ if($props -contains $k){ $y=[double]$pl.$k; break } }
      if($null -ne $x){ $pads += [pscustomobject]@{ net=$pl.netName; x=$x; y=$y } }
    } catch {}
  }
}
Write-Output "pads parsed=$($pads.Count)"
$centers=@(@(94,207),@(346,207),@(580,537),@(1060,527),@(1225,1880),@(1730,700))
foreach($c in $centers){
  $near = $pads | Where-Object { [math]::Abs($_.x-$c[0]) -lt 70 -and [math]::Abs($_.y-$c[1]) -lt 70 }
  $desc = ($near | ForEach-Object { "($([math]::Round($_.x)),$([math]::Round($_.y))){$($_.net)}" }) -join ' '
  Write-Output ("spoke-center ({0},{1}) -> pads: {2}" -f $c[0],$c[1],$desc)
}
# 过孔坐标字段确认
foreach($ln in $lines){
  if($ln.StartsWith('{"type":"VIA"')){
    $pl=Get-Payload $ln | ConvertFrom-Json
    Write-Output ('VIA props: ' + (($pl.PSObject.Properties.Name) -join ','))
    break
  }
}
