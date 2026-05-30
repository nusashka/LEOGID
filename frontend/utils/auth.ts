export function maskEmail(email: string): string {
  const [name = '', domain = ''] = email.split('@');
  if (!name || !domain) {
    return email;
  }

  const [domainName = '', ...zoneParts] = domain.split('.');
  const nameVisible = name.slice(0, Math.min(4, name.length));
  const domainVisible = domainName.slice(0, Math.min(2, domainName.length));
  const nameMask = '*'.repeat(Math.max(name.length - nameVisible.length, 0));
  const domainMask = '*'.repeat(Math.max(domainName.length - domainVisible.length, 0));
  const zone = zoneParts.length > 0 ? `.${zoneParts.join('.')}` : '';

  return `${nameVisible}${nameMask}@${domainVisible}${domainMask}${zone}`;
}
