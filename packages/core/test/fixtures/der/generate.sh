#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
#
# Generates the DER fixtures for the detection unit tests from the test keys
# in corpus/keys. Run by hand with OpenSSL 3 or later; the output is
# committed and the CI never runs this script. Keys here are test keys only.
set -euo pipefail
cd "$(dirname "$0")"
keys=../../../../../corpus/keys
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

subj="/CN=Fixture Test/O=PKI Inspector Tests"
openssl req -new -x509 -key "$keys/ec-p256.key.pem" -subj "$subj" \
  -days 7300 -set_serial 0x1001 -outform DER -out certificate.der
openssl req -new -key "$keys/ec-p256.key.pem" -subj "$subj" \
  -outform DER -out csr.der

# A CRL needs a minimal CA directory.
mkdir -p "$work/ca"
touch "$work/ca/index.txt"
echo 1000 > "$work/ca/crlnumber"
cat > "$work/ca.cnf" <<CNF
[ca]
default_ca = test
[test]
database = $work/ca/index.txt
crlnumber = $work/ca/crlnumber
default_md = sha256
default_crl_days = 30
CNF
openssl x509 -inform DER -in certificate.der -out "$work/cert.pem"
openssl ca -config "$work/ca.cnf" -gencrl -keyfile "$keys/ec-p256.key.pem" \
  -cert "$work/cert.pem" -out "$work/crl.pem" 2>/dev/null
openssl crl -in "$work/crl.pem" -outform DER -out crl.der

openssl crl2pkcs7 -nocrl -certfile "$work/cert.pem" -outform DER -out pkcs7.der
openssl crl2pkcs7 -in "$work/crl.pem" -certfile "$work/cert.pem" \
  -outform DER -out pkcs7-with-crl.der
openssl pkcs12 -export -inkey "$keys/ec-p256.key.pem" -in "$work/cert.pem" \
  -passout pass:test -out pkcs12.der

openssl pkey -in "$keys/ec-p256.key.pem" -outform DER -out pkcs8-ec.der
openssl pkey -in "$keys/ed25519.key.pem" -outform DER -out pkcs8-ed25519.der
openssl pkey -in "$keys/rsa-2048.key.pem" -traditional -outform DER -out pkcs1-rsa.der
openssl ec -in "$keys/ec-p256.key.pem" -outform DER -out sec1-ec.der 2>/dev/null
openssl pkcs8 -topk8 -in "$keys/ec-p256.key.pem" -passout pass:test \
  -outform DER -out pkcs8-encrypted.der
openssl pkey -in "$keys/ec-p256.key.pem" -pubout -outform DER -out spki-ec.der
openssl rsa -in "$keys/rsa-2048.key.pem" -RSAPublicKey_out -outform DER \
  -out pkcs1-rsa-public.der 2>/dev/null
