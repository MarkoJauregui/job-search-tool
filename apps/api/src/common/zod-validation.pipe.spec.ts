import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from './zod-validation.pipe.js';

describe('ZodValidationPipe', () => {
  const schema = z.strictObject({
    name: z.string().trim().min(1),
    age: z.coerce.number().int().optional(),
  });
  const pipe = new ZodValidationPipe(schema);

  it('returns what the schema produced, not the raw input', () => {
    expect(pipe.transform({ name: '  Ada ', age: '36' })).toEqual({
      name: 'Ada',
      age: 36,
    });
  });

  it('answers bad input with a 400 that says which field is wrong', () => {
    let thrown: unknown;
    try {
      pipe.transform({ name: '', extra: true });
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(BadRequestException);
    const body = (thrown as BadRequestException).getResponse();
    expect(body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
    const { message } = body as { message: string[] };
    expect(message).toHaveLength(2);
    expect(message.some((line) => line.startsWith('name: '))).toBe(true);
  });

  it('leaves the field name out when the problem is the whole value', () => {
    const idPipe = new ZodValidationPipe(z.string().min(3, 'Too short'));
    let thrown: unknown;
    try {
      idPipe.transform('ab');
    } catch (error) {
      thrown = error;
    }

    expect((thrown as BadRequestException).getResponse()).toMatchObject({
      message: ['Too short'],
    });
  });
});
