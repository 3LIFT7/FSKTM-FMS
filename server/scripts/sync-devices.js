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

  if (!loginRes.data?.token) {
    console.error('Failed to log in:', loginRes);
    return;
  }

  const token = loginRes.data.token;
  console.log('Logged in successfully!');

  const authHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };

  // 1. Move Cisco 2901 Router back to CISCO Lab (location_id: 31)
  console.log('Updating Cisco 2901 Router location to CISCO Lab (31)...');
  const updateRouter = await requestFn({
    hostname: 'localhost',
    port: 5001,
    path: '/api/devices/1',
    method: 'PUT',
    headers: authHeaders
  }, {
    name: 'Cisco 2901 Integrated Services Router',
    category: 'Networking',
    serial_number: 'RTR-CSC-2901',
    location_id: 31,
    is_loanable: false,
    specs: '2 GE Ports, 4 EHWIC Slots, 2 DSP Slots. Fixed Rack Unit.',
    status: 'available'
  });
  console.log('Update router result:', updateRouter.status, updateRouter.data?.success);

  // 2. Add devices for SAV (location_id: 4) and MRM (location_id: 2)
  const newDevices = [
    {
      name: 'Rode RodeCaster Pro II Audio Studio Console',
      category: 'Audio/Visual',
      serial_number: 'AUD-ROD-CP2',
      location_id: 4,
      specs: 'Integrated audio production studio, 4 XLR inputs, 8 motorized faders. Fixed Studio Console.',
      is_loanable: false,
      status: 'available'
    },
    {
      name: 'Blackmagic Studio Camera 4K Pro G2',
      category: 'Media',
      serial_number: 'CAM-BMD-ST4K',
      location_id: 4,
      specs: '12G-SDI, 7" HDR touchscreen, Micro Four Thirds mount. Fixed Studio Pedestal Camera.',
      is_loanable: false,
      status: 'available'
    },
    {
      name: 'Genelec 8030C Studio Monitors (Pair)',
      category: 'Audio/Visual',
      serial_number: 'SPK-GEN-8030',
      location_id: 4,
      specs: 'Bi-amplified active studio monitors, sound-isolated acoustic mount. Fixed Studio Monitors.',
      is_loanable: false,
      status: 'available'
    },
    {
      name: 'HTC Vive Pro 2 Space Tracking Rig (Fixed)',
      category: 'VR / AR',
      serial_number: 'VR-VIVE-FIXED',
      location_id: 2,
      specs: 'Fixed ceiling-mounted SteamVR 2.0 Base Stations, tethered workstation rig.',
      is_loanable: false,
      status: 'available'
    }
  ];

  for (const dev of newDevices) {
    console.log(`Creating device: ${dev.name}...`);
    const res = await requestFn({
      hostname: 'localhost',
      port: 5001,
      path: '/api/devices',
      method: 'POST',
      headers: authHeaders
    }, dev);
    console.log(`Created ${dev.name}:`, res.status, res.data?.success);
  }

  console.log('Done syncing devices!');
}

if (require.main === module) {
  run().catch((err) => {
    console.error('Device synchronization failed:', err);
    process.exitCode = 1;
  });
}

module.exports = { run };
