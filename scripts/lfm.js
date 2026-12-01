// ListenBrainz version of the now playing / last played widget
// original idea from https://deathlobotomy.nekoweb.org

const username = "archer_uwu" //
const LB_API = "https://api.listenbrainz.org/1/user/" + encodeURIComponent(username)
const PROFILE_URL = "https://listenbrainz.org/user/" + encodeURIComponent(username) + "/"

// shown when a track has no cover art (keeps the 80x80 box from collapsing)
const PLACEHOLDER_COVER =
    "data:image/svg+xml;utf8," + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">' +
        '<rect width="80" height="80" fill="#222"/></svg>')

async function lbGet(path) {
    const res = await fetch(LB_API + path)
    if (!res.ok) throw new Error("ListenBrainz returned " + res.status)
    return (await res.json()).payload
}

function relativeTime(time, time_text) {
    var time_now = Math.round(Date.now() / 1000)
    var time_diff = time_now - time

    let SEC_IN_MIN = 60
    let SEC_IN_HOUR = SEC_IN_MIN * 60
    let SEC_IN_DAY = SEC_IN_HOUR * 24

    if (time_diff < SEC_IN_HOUR) {
        let minutes = Math.round(time_diff / SEC_IN_MIN)
        return "was listening " + minutes + " minute" +
            ((minutes != 1) ? "s" : "") + " ago:"
    }
    if (time_diff >= SEC_IN_HOUR && time_diff < SEC_IN_DAY) {
        let hours = Math.round(time_diff / SEC_IN_HOUR)
        return "was listening " + hours + " hour" +
            ((hours != 1) ? "s" : "") + " ago:"
    }
    return time_text
}

// "29 Nov 2026, 14:03" style, same look last.fm used for older plays
function formatDate(unix) {
    return new Date(unix * 1000).toLocaleString("en-GB", {
        day: "numeric", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit", hour12: false
    })
}

function getTrackLink(meta) {
    const info = meta.additional_info || {}
    const mapping = meta.mbid_mapping || {}
    if (info.origin_url) return info.origin_url
    const recording = mapping.recording_mbid || info.recording_mbid
    if (recording) return "https://musicbrainz.org/recording/" + recording
    return PROFILE_URL
}

function getCoverLink(meta) {
    const info = meta.additional_info || {}
    const mapping = meta.mbid_mapping || {}
    const release = mapping.caa_release_mbid || mapping.release_mbid || info.release_mbid
    if (release) return "https://coverartarchive.org/release/" + release + "/front-250"
    return PLACEHOLDER_COVER
}

async function updateNowPlaying() {
    let listen = null
    let now_playing = false

    // is something playing right now
    try {
        const playing = await lbGet("/playing-now")
        if (playing.playing_now && playing.listens.length > 0) {
            listen = playing.listens[0]
            now_playing = true
        }
    } catch (e) {
        console.error(e)
    }

    // otherwise fall back to the last listen
    if (!listen) {
        const recent = await lbGet("/listens?count=1")
        if (!recent.listens || recent.listens.length === 0) return
        listen = recent.listens[0]
    }

    const meta = listen.track_metadata
    const track = meta.track_name
    const artist = meta.artist_name
    const trackLink = getTrackLink(meta)
    const imageLink = getCoverLink(meta)

    let relative_time = null
    if (!now_playing && listen.listened_at) {
        relative_time = relativeTime(listen.listened_at, formatDate(listen.listened_at))
    }

    const trackElem = document.getElementById('track')
    const artistElem = document.getElementById('artist')
    const dateElem = document.getElementById('date')
    const albumcoverElem = document.getElementById('album-cover')

    const trackLinkElem = document.createElement('a')
    trackLinkElem.id = "track"
    trackLinkElem.href = trackLink
    trackLinkElem.target = "_blank"
    trackLinkElem.textContent = track

    const userLinkElem = document.createElement('a')
    userLinkElem.href = PROFILE_URL
    userLinkElem.target = "_blank"
    userLinkElem.textContent = (relative_time != null) ? relative_time : "currently playing:"

    trackElem.appendChild(trackLinkElem)
    artistElem.textContent = artist
    dateElem.appendChild(userLinkElem)
    albumcoverElem.src = imageLink

    console.log(
        "Artist: " + artist + "\n" +
        "Track: " + track + "\n" +
        "Date: " + relative_time + "\n" +
        "Now playing: " + now_playing)
}

updateNowPlaying().catch(e => console.error("couldn't load listenbrainz data:", e))