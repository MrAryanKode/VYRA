
# VYRA media helper: reads the real Windows media session (GSMTC)
# and accepts transport and seek commands on stdin.
#
# Commands:
#   toggle
#   play
#   pause
#   next
#   prev
#   seek:<milliseconds>
#
# stdout: one JSON object per line.
# Exits when stdin closes so the helper is never orphaned.
#
# NOTE: stdin/stdout use raw streams. Console.ReadLineAsync()
# is avoided because it can behave synchronously in Windows PowerShell.

$utf8 = New-Object System.Text.UTF8Encoding($false)
$out = New-Object System.IO.StreamWriter([Console]::OpenStandardOutput(), $utf8)
$out.AutoFlush = $true
$inp = New-Object System.IO.StreamReader([Console]::OpenStandardInput(), $utf8)

function Emit($obj) {
    $out.WriteLine(($obj | ConvertTo-Json -Compress -Depth 4))
}

function Fail($msg) {
    Emit @{ type = 'fatal'; message = [string]$msg }
    exit 2
}

try {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime

    $null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
    $null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime]
    $null = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime]
}
catch {
    Fail ("Windows media APIs could not be loaded: " + $_.Exception.Message)
}

$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and
    $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

function Await($op, [Type]$type) {
    try {
        $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op))

        if ($task.Wait(5000)) {
            return $task.Result
        }
    }
    catch {
        [Console]::Error.WriteLine('await: ' + $_.Exception.Message)
    }

    return $null
}

function Get-Thumb($props) {
    try {
        if ($null -eq $props.Thumbnail) {
            return $null
        }

        $ras = Await ($props.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])

        if ($null -eq $ras) {
            return $null
        }

        $mime = $ras.ContentType
        $net = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($ras)
        $ms = New-Object System.IO.MemoryStream

        $net.CopyTo($ms)
        $net.Dispose()
        $ras.Dispose()

        if ($ms.Length -eq 0 -or $ms.Length -gt 3MB) {
            return $null
        }

        if ($mime -notmatch '^image/(png|jpeg|gif|bmp|webp)$') {
            $mime = 'image/jpeg'
        }

        return 'data:' + $mime + ';base64,' + [Convert]::ToBase64String($ms.ToArray())
    }
    catch {
        return $null
    }
}

$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])

if ($null -eq $mgr) {
    Fail 'Could not open the Windows media session manager (needs Windows 10 1809 or later).'
}

Emit @{ type = 'ready' }

$pending = $inp.ReadLineAsync()

$lastKey = $null
$lastStatus = $null
$lastEmit = [DateTime]::MinValue

$thumbKey = $null
$thumbTries = 0
$thumbSent = $false

$wasNone = $false
$force = $false
$emittedAny = $false

while ($true) {

    # Check for commands every 100 ms.
    # Read the media session approximately every 500 ms.

    for ($i = 0; $i -lt 5; $i++) {

        if ($pending.IsCompleted) {

            $line = $pending.Result

            if ($null -eq $line) {
                exit 0
            }

            try {
                $s = $mgr.GetCurrentSession()

                if ($null -ne $s) {

                    $command = $line.Trim()

                    # REAL SEEK SUPPORT
                    # Format: seek:<milliseconds>
                    if ($command -match '^seek:(\d+)$') {

                        $targetMs = [long]$Matches[1]
                        $timeline = $s.GetTimelineProperties()

                        $durationMs = [math]::Max(
                            0,
                            ($timeline.EndTime - $timeline.StartTime).TotalMilliseconds
                        )

                        if ($durationMs -gt 0) {

                            # Clamp requested position to track duration.
                            $targetMs = [math]::Min(
                                $targetMs,
                                [long]$durationMs
                            )

                            # GSMTC expects ticks (100-nanosecond units).
                            # Include StartTime to convert relative track position
                            # into the timeline's absolute position.
                            $targetTicks = [long]$timeline.StartTime.Ticks + ($targetMs * 10000L)

                            [void]$s.TryChangePlaybackPositionAsync($targetTicks)

                            $force = $true
                        }
                    }
                    else {

                        # Standard transport commands.
                        switch ($command) {
                            'toggle' {
                                [void]$s.TryTogglePlayPauseAsync()
                            }

                            'play' {
                                [void]$s.TryPlayAsync()
                            }

                            'pause' {
                                [void]$s.TryPauseAsync()
                            }

                            'next' {
                                [void]$s.TrySkipNextAsync()
                            }

                            'prev' {
                                [void]$s.TrySkipPreviousAsync()
                            }
                        }

                        $force = $true
                    }
                }
            }
            catch {
                [Console]::Error.WriteLine('command: ' + $_.Exception.Message)
            }

            $pending = $inp.ReadLineAsync()
        }

        Start-Sleep -Milliseconds 100
    }

    try {

        $s = $mgr.GetCurrentSession()

        if ($null -eq $s) {

            if (-not $wasNone -or -not $emittedAny) {
                Emit @{ type = 'none' }

                $wasNone = $true
                $emittedAny = $true
                $lastKey = $null
            }

            continue
        }

        $wasNone = $false

        $props = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])

        if ($null -eq $props) {
            continue
        }

        $info = $s.GetPlaybackInfo()

        $status = switch ($info.PlaybackStatus.ToString()) {
            'Playing' { 'playing' }
            'Paused'  { 'paused' }
            default   { 'stopped' }
        }

        $tl = $s.GetTimelineProperties()

        $dur = [math]::Max(
            0,
            ($tl.EndTime - $tl.StartTime).TotalMilliseconds
        )

        $pos = [math]::Max(
            0,
            ($tl.Position - $tl.StartTime).TotalMilliseconds
        )

        if ($status -eq 'playing' -and $dur -gt 0) {
            $pos += ([DateTimeOffset]::Now - $tl.LastUpdatedTime).TotalMilliseconds
        }

        if ($dur -gt 0) {
            $pos = [math]::Min($pos, $dur)
        }

        $key = '{0}|{1}|{2}|{3}' -f `
            $s.SourceAppUserModelId, `
            $props.Title, `
            $props.Artist, `
            $props.AlbumTitle

        if ($key -ne $thumbKey) {
            $thumbKey = $key
            $thumbTries = 0
            $thumbSent = $false
        }

        $thumb = $null
        $hasThumb = $false

        if (-not $thumbSent -and $thumbTries -lt 6) {

            $thumbTries++

            $thumb = Get-Thumb $props

            if ($null -ne $thumb) {
                $thumbSent = $true
                $hasThumb = $true
            }
        }

        $due = ([DateTime]::UtcNow - $lastEmit).TotalMilliseconds -ge 4000

        if ($force -or $key -ne $lastKey -or $status -ne $lastStatus -or $hasThumb -or $due) {

            $obj = @{
                type = 'session'

                app = [string]$s.SourceAppUserModelId

                title = [string]$props.Title
                artist = [string]$props.Artist
                album = [string]$props.AlbumTitle

                status = $status

                positionMs = [math]::Round($pos)
                durationMs = [math]::Round($dur)

                trackKey = $key

                canPrev = [bool]$info.Controls.IsPreviousEnabled
                canNext = [bool]$info.Controls.IsNextEnabled

                canToggle = [bool](
                    $info.Controls.IsPlayEnabled -or
                    $info.Controls.IsPauseEnabled
                )
            }

            if ($hasThumb) {
                $obj.thumb = $thumb
            }
            elseif ($key -ne $lastKey) {
                $obj.thumb = $null
            }

            Emit $obj

            $emittedAny = $true

            $lastKey = $key
            $lastStatus = $status
            $lastEmit = [DateTime]::UtcNow
            $force = $false
        }
    }
    catch {
        [Console]::Error.WriteLine('tick: ' + $_.Exception.Message)
    }
}
