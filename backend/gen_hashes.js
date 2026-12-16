// Script utilitario: genera hashes MD5 con el módulo nativo crypto de Node.js
const crypto = require('crypto');

function md5(texto) {
  return crypto.createHash('md5').update(String(texto), 'utf8').digest('hex');
}

console.log('ADMIN_HASH='         + md5('Admin2027!'));
console.log('DIRECTOR_HASH='      + md5('Director2027!'));
console.log('SECRETARIA_HASH='    + md5('Secretaria2027!'));
console.log('DOCENTE_HASH='       + md5('Docente2027!'));
console.log('REPRESENTANTE_HASH=' + md5('Representante2027!'));
