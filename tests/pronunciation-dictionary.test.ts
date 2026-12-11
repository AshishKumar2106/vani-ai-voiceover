import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyPronunciationDictionary as apply } from '../pronunciation-dictionary.ts';

const hi = { originalWord: 'नमस्ते', phoneticSub: 'नमस्कार' };
const en = { originalWord: 'hello', phoneticSub: 'hullo' };
const cases = [
  ['Hindi standalone', 'नमस्ते', [hi], 'नमस्कार'],
  ['Hindi punctuation and repetition', 'नमस्ते, नमस्ते!', [hi], 'नमस्कार, नमस्कार!'],
  ['Hindi sentence and danda', 'आपको नमस्ते।', [hi], 'आपको नमस्कार।'],
  ['Hindi larger words', 'अनमस्ते नमस्तेजी नमस्ते', [hi], 'अनमस्ते नमस्तेजी नमस्कार'],
  ['Hindi combining marks', 'नमस्तें नमस्ते', [hi], 'नमस्तें नमस्कार'],
  ['English case insensitive', 'Hello HELLO hello!', [en], 'hullo hullo hullo!'],
  ['English larger words and identifiers', 'shelloworld hello2 _hello hello', [en], 'shelloworld hello2 _hello hullo'],
  ['Roman Hinglish', 'Namaste dosto, welcome!', [{ originalWord: 'namaste', phoneticSub: 'namastay' }], 'namastay dosto, welcome!'],
  ['Mixed scripts', 'Hello दोस्तों, नमस्ते!', [hi, en], 'hullo दोस्तों, नमस्कार!'],
  ['Adjacent scripts', 'helloनमस्ते नमस्तेhello', [hi, en], 'helloनमस्ते नमस्तेhello'],
  ['Regex metacharacters and hyphen', 'C++ a-b a.b axb', [{ originalWord: 'C++', phoneticSub: 'CPP' }, { originalWord: 'a-b', phoneticSub: 'AB' }, { originalWord: 'a.b', phoneticSub: 'DOT' }], 'CPP AB DOT axb'],
  ['Literal replacement dollars', 'hello', [{ originalWord: 'hello', phoneticSub: '$&' }], '$&'],
  ['Joiners', 'नमस्ते\u200Dजी नमस्ते', [hi], 'नमस्ते\u200Dजी नमस्कार'],
  ['Empty dictionary', 'नमस्ते Hello', [], 'नमस्ते Hello'],
  ['Malformed dictionary entries', 'hello', [null, {}, { originalWord: 5, phoneticSub: 'x' }, en], 'hullo'],
] as const;
for (const [name, input, dictionary, expected] of cases) {
  test(name, () => assert.equal(apply(input, dictionary), expected));
}
