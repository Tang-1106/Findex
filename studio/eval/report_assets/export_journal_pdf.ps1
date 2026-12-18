$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$docxPath = Join-Path $repoRoot '金融计量学结课报告.docx'
$pdfPath  = Join-Path $repoRoot '金融计量学结课报告.pdf'

$beforePids = @(Get-Process -Name WINWORD -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id)
$word = $null
$doc  = $null
try {
    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
    $word.DisplayAlerts = 0
    # Open READ-ONLY ($true) so Word NEVER writes theme colors back into our audited monochrome DOCX!
    $doc = $word.Documents.Open($docxPath, $false, $true)
    $doc.Fields.Update() | Out-Null
    foreach ($sec in $doc.Sections) {
        foreach ($hf in @($sec.Headers, $sec.Footers)) {
            for ($i = 1; $i -le 3; $i++) {
                try { $hf.Item($i).Range.Fields.Update() | Out-Null } catch {}
            }
        }
    }
    $doc.Repaginate()
    $doc.ExportAsFixedFormat($pdfPath, 17, $false, 0, 0, 1, 1, 0, $true, $true, 1)
    $pages = $doc.ComputeStatistics(2)
    Write-Output "Journal PDF exported cleanly: $pdfPath (Word pages=$pages)"
} finally {
    if ($null -ne $doc) {
        try { $doc.Close(0) } catch {}
        [System.Runtime.Interopservices.Marshal]::ReleaseComObject($doc) | Out-Null
    }
    if ($null -ne $word) {
        try { $word.Quit(0) } catch {}
        [System.Runtime.Interopservices.Marshal]::ReleaseComObject($word) | Out-Null
    }
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
    [GC]::Collect()
    Start-Sleep -Milliseconds 400
    # Terminate ONLY headless WINWORD spawned by THIS export script if COM RCW lingered
    $afterProcs = Get-Process -Name WINWORD -ErrorAction SilentlyContinue | Where-Object {
        ($_.Id -notin $beforePids) -and ($_.MainWindowHandle -eq 0)
    }
    foreach ($p in $afterProcs) {
        try { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } catch {}
    }
}
