function parseAccessories(value) {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value !== 'string') return [];

  const trimmed = value.trim();
  if (!trimmed) return [];

  const parseLegacyList = () => trimmed.split(',').map((item) => item.trim()).filter(Boolean);
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item).trim()).filter(Boolean);
    }
  } catch {
    return parseLegacyList();
  }

  return parseLegacyList();
}

function serializeAccessories(value) {
  const accessories = parseAccessories(value);
  return accessories.length > 0 ? JSON.stringify(accessories) : null;
}

module.exports = { parseAccessories, serializeAccessories };
