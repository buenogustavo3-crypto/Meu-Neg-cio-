import { describe, expect, it } from 'vitest';
import { centsToInput, parseMoney } from './format';

describe('parseMoney: valores digitados no padrão brasileiro', () => {
  it('lê ponto como separador de milhar (auditoria: "1.500" virava R$ 1,50)', () => {
    expect(parseMoney('1.500')).toBe(150_000);
    expect(parseMoney('10.000')).toBe(1_000_000);
    expect(parseMoney('1.234.567')).toBe(123_456_700);
  });

  it('lê vírgula como separador decimal', () => {
    expect(parseMoney('1.500,00')).toBe(150_000);
    expect(parseMoney('1.234,56')).toBe(123_456);
    expect(parseMoney('12,5')).toBe(1_250);
    expect(parseMoney('0,29')).toBe(29);
    expect(parseMoney(',5')).toBe(50);
    expect(parseMoney('80,')).toBe(8_000);
  });

  it('aceita inteiros, prefixo R$ e espaços', () => {
    expect(parseMoney('150')).toBe(15_000);
    expect(parseMoney('R$ 80')).toBe(8_000);
    expect(parseMoney(' R$ 1.500,90 ')).toBe(150_090);
    expect(parseMoney('0')).toBe(0);
  });

  it('aceita ponto decimal com 1 ou 2 casas (digitação no padrão americano)', () => {
    expect(parseMoney('80.5')).toBe(8_050);
    expect(parseMoney('2.50')).toBe(250);
  });

  it('calcula centavos sem erro de ponto flutuante', () => {
    expect(parseMoney('0,07')).toBe(7);
    expect(parseMoney('1,01')).toBe(101);
    expect(parseMoney('19,99')).toBe(1_999);
    expect(parseMoney('1.000.000,03')).toBe(100_000_003);
  });

  it('recusa o que não é um valor válido em vez de adivinhar', () => {
    for (const bad of ['', '   ', 'abc', '1,2,3', '1.2.3', '12.34.5', '1.50.000', '1,234', '-10', '1e5', '12,345', '1.5000']) {
      expect(parseMoney(bad)).toBeNull();
    }
  });

  it('recusa valores absurdamente grandes', () => {
    expect(parseMoney('999999999999')).toBeNull();
    expect(parseMoney('99.999.999.999,99')).toBe(9_999_999_999_999);
  });

  it('centsToInput mostra o valor interpretado com separador de milhar', () => {
    expect(centsToInput(150_000)).toBe('1.500,00');
    expect(centsToInput(7)).toBe('0,07');
    expect(centsToInput(123_456_789)).toBe('1.234.567,89');
  });

  it('faz ida e volta com centsToInput', () => {
    for (const cents of [0, 7, 101, 150_000, 123_456_789]) {
      expect(parseMoney(centsToInput(cents))).toBe(cents);
    }
  });
});
