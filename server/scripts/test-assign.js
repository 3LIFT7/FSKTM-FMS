const request = require('./httpRequest');

async function run(requestFn = request) {
  const email = process.env.FSKTM_TECHNICIAN_EMAIL;
  const password = process.env.FSKTM_TECHNICIAN_PASSWORD;
  if (!email || !password) {
    throw new Error('Set FSKTM_TECHNICIAN_EMAIL and FSKTM_TECHNICIAN_PASSWORD before running this script.');
  }

  console.log('Logging in as technician...');
  const loginRes = await requestFn({
    hostname: 'localhost',
    port: 5001,
    path: '/api/auth/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, {
    email,
    password
  });

  const token = loginRes.data?.token;
  if (!token) {
    throw new Error('Technician login failed; check the configured credentials.');
  }
  const authHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };

  console.log('Assigning device 37 to MRM (location 2) via locations update...');
  const locUpdate = await requestFn({
    hostname: 'localhost',
    port: 5001,
    path: '/api/locations/2',
    method: 'PUT',
    headers: authHeaders
  }, {
    name: 'Makmal Realiti Maya',
    code: 'MRM',
    capacity: 30,
    category: 'Specialized Lab',
    description: 'Virtual & Augmented Reality lab with HTC Vive and Oculus Quest rigs.',
    status: 'available',
    device_ids: [37]
  });

  console.log('Loc update response:', locUpdate.status, locUpdate.data?.success);

  // Check device 37
  const devCheck = await requestFn({
    hostname: 'localhost',
    port: 5001,
    path: '/api/devices/37',
    method: 'GET',
    headers: authHeaders
  });

  console.log('Device 37 after assignment:', {
    name: devCheck.data?.device?.name,
    location_id: devCheck.data?.device?.location_id,
    is_loanable: devCheck.data?.device?.is_loanable
  });
}

if (require.main === module) {
  run().catch((err) => {
    console.error('Device assignment failed:', err);
    process.exitCode = 1;
  });
}

module.exports = { run };
