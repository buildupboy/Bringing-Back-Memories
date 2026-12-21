const uriPrefixes = [
  '', 'http://www.', 'https://www.', 'http://', 'https://', 'tel:', 'mailto:',
  'ftp://anonymous:anonymous@', 'ftp://ftp.', 'ftps://', 'sftp://', 'smb://',
  'nfs://', 'ftp://', 'dav://', 'news:', 'telnet://', 'imap:', 'rtsp:', 'urn:',
  'pop:', 'sip:', 'sips:', 'tftp:', 'btspp://', 'btl2cap://', 'btgoep://',
  'tcpobex://', 'irdaobex://', 'file://', 'urn:epc:id:', 'urn:epc:tag:',
  'urn:epc:pat:', 'urn:epc:raw:', 'urn:epc:', 'urn:nfc:',
];

export function decodeNfcUrlRecord(record) {
  if (record?.recordType !== 'url') return null;
  if (typeof record.data === 'string') return record.data;

  const payload = record.data;
  let bytes;
  if (payload instanceof DataView) bytes = new Uint8Array(payload.buffer, payload.byteOffset, payload.byteLength);
  else if (payload instanceof ArrayBuffer) bytes = new Uint8Array(payload);
  else if (ArrayBuffer.isView(payload)) bytes = new Uint8Array(payload.buffer, payload.byteOffset, payload.byteLength);
  else return null;
  if (!bytes.length) return null;

  const prefix = uriPrefixes[bytes[0]];
  if (prefix === undefined) return null;
  try {
    return prefix + new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(1));
  } catch {
    return null;
  }
}

export function nfcUrlMatches(records, expectedUrl) {
  let expected;
  try { expected = new URL(expectedUrl).href; } catch { return false; }
  return [...(records ?? [])].some((record) => {
    const value = decodeNfcUrlRecord(record);
    try { return value !== null && new URL(value).href === expected; } catch { return false; }
  });
}
