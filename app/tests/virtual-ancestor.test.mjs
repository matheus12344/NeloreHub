import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVirtualAncestorId,
  extractAncestorSubtreeFromChild,
  normalizeComparableName,
  normalizeRgdComparable,
  parseVirtualAncestorId,
} from '../utils/virtualAncestor.ts';

test('buildVirtualAncestorId and parseVirtualAncestorId round-trip accented ancestor metadata', () => {
  const token = buildVirtualAncestorId({
    name: 'ONÇA DA INDIANA',
    rgd: '1538 - PO',
    sex: 'F',
    slot: 'mother',
    childId: 'animal-123',
  });
  assert.ok(token.startsWith('ancestral~'));

  const parsed = parseVirtualAncestorId(encodeURIComponent(token));
  assert.deepEqual(parsed, {
    name: 'ONÇA DA INDIANA',
    rgd: '1538 - PO',
    sex: 'F',
    slot: 'mother',
    childId: 'animal-123',
  });
});

test('extractAncestorSubtreeFromChild shifts child genealogy up to clicked ancestor ficha', () => {
  const chui = {
    id: 'chui-1',
    name: 'CHUÍ',
    genealogy: {
      motherName: 'ONÇA',
      maternalGrandfatherName: 'INDIANO',
      maternalGrandfatherRgd: '14',
      maternalGrandmotherName: 'JAGUATIRICA II',
      maternalGrandmotherId: 'jag-id',
    },
    pedigree: {
      greatGrandparents: {
        maternalGGF1Name: 'PAI DO INDIANO',
      },
      greatGreatGrandparents: {
        maternalGGGF1Name: 'TRISAVO MAT 1',
      },
    },
  };

  const shifted = extractAncestorSubtreeFromChild(chui, 'mother');
  assert.equal(shifted.genealogy.fatherName, 'INDIANO');
  assert.equal(shifted.genealogy.fatherRgd, '14');
  assert.equal(shifted.genealogy.motherName, 'JAGUATIRICA II');
  assert.equal(shifted.genealogy.motherId, 'jag-id');
  assert.equal(shifted.genealogy.paternalGrandfatherName, 'PAI DO INDIANO');
  assert.equal(shifted.pedigree.greatGrandparents.paternalGGF1Name, 'TRISAVO MAT 1');
});

test('normalizeRgdComparable ignores placeholder tokens and PO suffixes', () => {
  assert.equal(normalizeRgdComparable('3987 - PO'), '3987');
  assert.equal(normalizeRgdComparable('Importado'), '');
  assert.equal(normalizeComparableName(' Baluarte   da Índia '), 'BALUARTE DA INDIA');
});
