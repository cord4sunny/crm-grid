import twilio from 'twilio';

const {
  TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN,
  TWILIO_PHONE_NUMBER,
  TWILIO_WEBHOOK_BASE_URL,
  TWILIO_API_KEY_SID,
  TWILIO_API_KEY_SECRET,
  TWILIO_TWIML_APP_SID,
} = process.env;

let _client = null;

export function getTwilioClient() {
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN) {
    throw { status: 500, error: 'TWILIO_NOT_CONFIGURED', message: 'Twilio credentials are missing' };
  }
  if (!_client) {
    _client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
  }
  return _client;
}

export function getTwilioConfig() {
  return {
    accountSid: TWILIO_ACCOUNT_SID,
    authToken: TWILIO_AUTH_TOKEN,
    phoneNumber: TWILIO_PHONE_NUMBER,
    webhookBaseUrl: TWILIO_WEBHOOK_BASE_URL,
    apiKeySid: TWILIO_API_KEY_SID,
    apiKeySecret: TWILIO_API_KEY_SECRET,
    twimlAppSid: TWILIO_TWIML_APP_SID,
  };
}

export function validateTwilioRequest(req, bodyParams, url) {
  if (process.env.TWILIO_SKIP_SIGNATURE_CHECK === 'true') return true;
  const signature = req.headers.get('x-twilio-signature');
  if (!signature || !TWILIO_AUTH_TOKEN) return false;
  return twilio.validateRequest(TWILIO_AUTH_TOKEN, signature, url, bodyParams);
}

export function generateBrowserAccessToken(identity) {
  if (!TWILIO_ACCOUNT_SID || !TWILIO_API_KEY_SID || !TWILIO_API_KEY_SECRET || !TWILIO_TWIML_APP_SID) {
    throw {
      status: 500,
      error: 'TWILIO_BROWSER_NOT_CONFIGURED',
      message: 'Twilio API Key / TwiML App SID not configured',
    };
  }

  const AccessToken = twilio.jwt.AccessToken;
  const VoiceGrant = AccessToken.VoiceGrant;

  const token = new AccessToken(
    TWILIO_ACCOUNT_SID,
    TWILIO_API_KEY_SID,
    TWILIO_API_KEY_SECRET,
    { identity, ttl: 3600 }
  );

  const voiceGrant = new VoiceGrant({
    outgoingApplicationSid: TWILIO_TWIML_APP_SID,
    incomingAllow: false,
  });

  token.addGrant(voiceGrant);
  return token.toJwt();
}

export function buildOutboundTwiml({ to, from, recordingStatusCallbackUrl, statusCallbackUrl }) {
  const VoiceResponse = twilio.twiml.VoiceResponse;
  const response = new VoiceResponse();

  const dial = response.dial({
    callerId: from || TWILIO_PHONE_NUMBER,
    record: 'record-from-answer-dual',
    recordingStatusCallback: recordingStatusCallbackUrl,
    recordingStatusCallbackEvent: ['completed'],
    recordingTrack: 'both',
  });

  dial.number({
    statusCallback: statusCallbackUrl,
    statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed'],
    statusCallbackMethod: 'POST',
  }, to);

  return response.toString();
}

export function buildConnectAgentTwiml({ agentPhone, recordingStatusCallbackUrl }) {
  const VoiceResponse = twilio.twiml.VoiceResponse;
  const response = new VoiceResponse();

  const dial = response.dial({
    callerId: TWILIO_PHONE_NUMBER,
    record: 'record-from-answer-dual',
    recordingStatusCallback: recordingStatusCallbackUrl,
    recordingStatusCallbackEvent: ['completed'],
    recordingTrack: 'both',
  });
  dial.number(agentPhone);

  return response.toString();
}

export function getWebhookUrl(path) {
  const base = (TWILIO_WEBHOOK_BASE_URL || '').replace(/\/$/, '');
  return `${base}${path}`;
}
