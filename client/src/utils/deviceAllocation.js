export function getDeviceAllocationMode(device) {
  return device?.location_id ? 'room' : 'pool';
}

export function getAllocationValues(mode, locationId) {
  if (mode === 'pool') return { isLoanable: true, locationId: null };
  const parsedId = Number(locationId);
  if (mode !== 'room' || !Number.isSafeInteger(parsedId) || parsedId <= 0) return null;
  return { isLoanable: false, locationId: parsedId };
}

export function normalizeDeviceAccessories(value) {
  let items = value;
  if (typeof value === 'string') {
    if (!value.trim()) return [];
    try {
      items = JSON.parse(value);
    } catch {
      items = value.split(',');
    }
  }
  if (typeof items === 'string') items = items.split(',');
  return Array.isArray(items)
    ? items.filter((item) => typeof item === 'string').map((item) => item.trim()).filter(Boolean)
    : [];
}
