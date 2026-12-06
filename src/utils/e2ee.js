const toBase64 = (buffer) => {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  bytes.forEach((b) => {
    binary += String.fromCharCode(b)
  })
  return btoa(binary)
}

const fromBase64 = (base64) =>
  Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))

async function derivePinKey(pin, saltBytes) {
  const enc = new TextEncoder()
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(pin),
    'PBKDF2',
    false,
    ['deriveKey']
  )

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

export async function generateE2EEKeyPair() {
  const keyPair = await window.crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey']
  )

  const pubJwk = await window.crypto.subtle.exportKey('jwk', keyPair.publicKey)
  const privJwk = await window.crypto.subtle.exportKey('jwk', keyPair.privateKey)

  return {
    publicKeyString: JSON.stringify(pubJwk),
    privateKeyString: JSON.stringify(privJwk),
    privateKey: keyPair.privateKey,
  }
}

export async function encryptPrivateKeyWithPin(privateKeyString, pin) {
  const salt = window.crypto.getRandomValues(new Uint8Array(16))
  const iv = window.crypto.getRandomValues(new Uint8Array(12))
  const wrappingKey = await derivePinKey(pin, salt)

  const encrypted = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    wrappingKey,
    new TextEncoder().encode(privateKeyString)
  )

  return JSON.stringify({
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(encrypted),
  })
}

export async function decryptPrivateKeyWithPin(encryptedJsonString, pin) {
  const { salt, iv, ciphertext } = JSON.parse(encryptedJsonString)
  const wrappingKey = await derivePinKey(pin, fromBase64(salt))

  const decrypted = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(iv) },
    wrappingKey,
    fromBase64(ciphertext)
  )

  const privateKeyString = new TextDecoder().decode(decrypted)
  const privateKey = await importPrivateKey(privateKeyString)

  return { privateKey, privateKeyString }
}

export async function importPrivateKey(privateKeyString) {
  return window.crypto.subtle.importKey(
    'jwk',
    JSON.parse(privateKeyString),
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey']
  )
}

async function deriveSharedAesKey(myPrivateKey, theirPublicKeyString) {
  const theirPublicKey = await window.crypto.subtle.importKey(
    'jwk',
    JSON.parse(theirPublicKeyString),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  )

  return window.crypto.subtle.deriveKey(
    { name: 'ECDH', public: theirPublicKey },
    myPrivateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

export async function encryptChatMessage(plaintext, myPrivateKey, theirPublicKeyString) {
  const sharedKey = await deriveSharedAesKey(myPrivateKey, theirPublicKeyString)
  const iv = window.crypto.getRandomValues(new Uint8Array(12))

  const encrypted = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    sharedKey,
    new TextEncoder().encode(plaintext)
  )

  return `e2ee:v1:${toBase64(iv)}:${toBase64(encrypted)}`
}

export async function decryptChatMessage(storedContent, myPrivateKey, theirPublicKeyString) {
  if (!storedContent || !storedContent.startsWith('e2ee:v1:')) {
    return storedContent
  }

  if (!myPrivateKey || !theirPublicKeyString) {
    return '🔒 Encrypted message'
  }

  try {
    const parts = storedContent.split(':')
    const iv = fromBase64(parts[2])
    const ciphertext = fromBase64(parts[3])
    const sharedKey = await deriveSharedAesKey(myPrivateKey, theirPublicKeyString)

    const decrypted = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      sharedKey,
      ciphertext
    )

    return new TextDecoder().decode(decrypted)
  } catch {
    return '🔒 Encrypted message (unable to decrypt)'
  }
}