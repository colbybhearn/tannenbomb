// Netlify runs this automatically after every verified (non-spam) form submission.
// It forwards RSVPs to the Google Apps Script that writes the Google Sheet.
//
// Setup: in Netlify, add the environment variable SHEET_WEBHOOK_URL (scope: Functions)
// set to the Apps Script web app URL including the token, e.g.
//   https://script.google.com/macros/s/XXXX/exec?token=YOUR_TOKEN
//
// Why not a Netlify outgoing webhook? Apps Script answers POSTs with a 302 redirect,
// which Netlify's webhook sender doesn't handle reliably, so it keeps disabling the hook.

exports.handler = async (event) => {
  const { payload } = JSON.parse(event.body || '{}')
  if (!payload || payload.form_name !== 'rsvp') {
    return { statusCode: 200, body: 'ignored' }
  }

  const url = process.env.SHEET_WEBHOOK_URL
  if (!url) {
    console.error('SHEET_WEBHOOK_URL is not set; RSVP not sent to the sheet')
    return { statusCode: 200, body: 'not configured' }
  }

  try {
    // fetch follows Google's 302 with a GET, which returns the script's response.
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: payload.data, created_at: payload.created_at }),
      redirect: 'follow'
    })
    const text = (await res.text()).slice(0, 200)
    if (!res.ok || text.trim() !== 'ok') {
      console.error(`Sheet rejected RSVP: HTTP ${res.status}: ${text}`)
    } else {
      console.log(`RSVP sent to sheet: ${payload.data && payload.data.name}`)
    }
  } catch (err) {
    console.error('Could not reach the sheet:', err)
  }

  // Always succeed so the submission itself is never affected.
  return { statusCode: 200, body: 'done' }
}
