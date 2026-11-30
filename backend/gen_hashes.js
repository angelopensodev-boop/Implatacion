// Script utilitario: genera hashes bcrypt para las contraseñas de prueba
const bcrypt = require('bcryptjs');

async function main() {
  const director   = await bcrypt.hash('Director2027!',   10);
  const secretaria = await bcrypt.hash('Secretaria2027!', 10);

  console.log('DIRECTOR_HASH='   + director);
  console.log('SECRETARIA_HASH=' + secretaria);
}

main();
