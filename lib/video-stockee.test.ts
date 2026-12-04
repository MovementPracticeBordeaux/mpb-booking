import { describe, it, expect } from 'vitest';
import { cheminPourEnvoi, cheminAppartientA, estVideoStockee, cheminVideo, extensionDe } from './video-stockee';

describe('vidéos stockées', () => {
  const id = '1b2c3d4e-0000-1111-2222-333344445555';
  it('construit un chemin dans le dossier de l\'élève', () => {
    const c = cheminPourEnvoi(id, 'armure-1::hollow-hold', 'mp4', 123);
    expect(c).toBe(`${id}/armure-1_hollow-hold-123.mp4`);
    expect(cheminAppartientA(c, id)).toBe(true);
  });
  it('refuse un chemin hors de son dossier', () => {
    expect(cheminAppartientA(`autre/x.mp4`, id)).toBe(false);
    expect(cheminAppartientA(`${id}/../autre/x.mp4`, id)).toBe(false);
    expect(cheminAppartientA(`${id}/sous/dossier.mp4`, id)).toBe(false);
  });
  it('reconnaît une vidéo stockée', () => {
    expect(estVideoStockee('storage:a/b.mp4')).toBe(true);
    expect(estVideoStockee('https://youtu.be/x')).toBe(false);
    expect(cheminVideo('storage:a/b.mp4')).toBe('a/b.mp4');
  });
  it('extension selon le format', () => {
    expect(extensionDe('video/mp4;codecs=avc1')).toBe('mp4');
    expect(extensionDe('video/webm;codecs=vp9')).toBe('webm');
    expect(extensionDe('video/quicktime')).toBe('mov');
  });
});
