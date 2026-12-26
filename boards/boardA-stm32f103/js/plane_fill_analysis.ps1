$src='U:\AI_Agent_Hardware\boards\boardA-stm32f103\eprj3\pcb\PCB1.epcb2'
$lines=[System.IO.File]::ReadAllLines($src)
function Get-Payload($line){ $i=$line.IndexOf('||'); $line.Substring($i+2).TrimEnd('|') }
$f15=(Get-Payload $lines[21846] | ConvertFrom-Json).fill
$f16=(Get-Payload $lines[21847] | ConvertFrom-Json).fill
Write-Output "L15 items=$($f15.Count)  L16 items=$($f16.Count)"
$same=$true
for($i=0;$i -lt $f15.Count;$i++){
  $a=($f15[$i].path | ConvertTo-Json -Compress -Depth 10)
  $b=($f16[$i].path | ConvertTo-Json -Compress -Depth 10)
  if($a -ne $b){ $same=$false; Write-Output "item $i DIFFERS" }
}
Write-Output "geometry identical: $same"
# 过孔清单
$vias=@()
foreach($ln in $lines){
  if($ln.StartsWith('{"type":"VIA"')){
    $pl=Get-Payload $ln | ConvertFrom-Json
    if($null -ne $pl.x){
      $vias += [pscustomobject]@{ net=$pl.netName; x=[double]$pl.x; y=[double]$pl.y }
    }
  }
}
Write-Output "via count=$($vias.Count)"
$vias | Group-Object net | ForEach-Object { Write-Output ("  net {0}: {1}" -f $_.Name, $_.Count) }
# 小填充块的 bbox 与最近过孔
Write-Output "--- L15 small fills vs nearest via ---"
foreach($it in ($f15 | Select-Object -Skip 1)){
  $nums = New-Object System.Collections.Generic.List[double]
  foreach($sub in $it.path){ foreach($tok in $sub){ $d=0.0; if([double]::TryParse([string]$tok,[ref]$d)){ $nums.Add($d) } } }
  $minx=($nums | Measure-Object -Minimum).Minimum; $maxx=($nums | Measure-Object -Maximum).Maximum
  # y 值取奇数下标近似不准，改用子路径首段
  $first=$it.path[0]
  $cx=[double]$first[0]; $cy=[double]$first[1]
  $best=$null; $bd=1e9
  foreach($v in $vias){ $d=[math]::Abs($v.x-$cx)+[math]::Abs($v.y-$cy); if($d -lt $bd){ $bd=$d; $best=$v } }
  Write-Output ("  fill start=({0:F0},{1:F0}) xrange=[{2:F0}..{3:F0}] nearest via=({4:F0},{5:F0}) net={6} dist={7:F0}" -f $cx,$cy,$minx,$maxx,$best.x,$best.y,$best.net,$bd)
}
