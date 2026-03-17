import { jest } from '@jest/globals';

// ── Creamos el send mock para controlarlo ─────────────────────
const mockSend = jest.fn();

jest.unstable_mockModule('@aws-sdk/client-dynamodb', () => ({
  DynamoDBClient: jest.fn().mockImplementation(() => ({ send: mockSend }))
}));

jest.unstable_mockModule('@aws-sdk/lib-dynamodb', () => ({
  DynamoDBDocumentClient: {
    from: jest.fn().mockReturnValue({ send: mockSend })
  },
  PutCommand: jest.fn().mockImplementation((params) => ({ input: params })),
  ScanCommand: jest.fn().mockImplementation((params) => ({ input: params }))
}));

// ── Importar handler DESPUÉS de los mocks ─────────────────────
const { handler } = await import('./index.mjs');

// ── Limpiar mocks antes de cada prueba ────────────────────────
beforeEach(() => {
  mockSend.mockReset();
});

// ── Prueba 1: GET devuelve lista ──────────────────────────────
test('GET devuelve statusCode 200', async () => {
  mockSend.mockResolvedValueOnce({
    Items: [
      {
        placa: 'ABC123',
        marca: 'Volvo',
        modelo: 'FH16',
        anio: '2022',
        estado: 'Activo',
        gps_device_id: 'GPS-001',
        created_at: '2026-03-17T00:00:00.000Z'
      }
    ]
  });

  const event = { httpMethod: 'GET' };
  const response = await handler(event);

  expect(response.statusCode).toBe(200);
  expect(JSON.parse(response.body)).toHaveProperty('camiones');
}, 10000);

// ── Prueba 2: POST sin campos requeridos ──────────────────────
test('POST sin placa devuelve error 400', async () => {
  const event = {
    httpMethod: 'POST',
    body: JSON.stringify({ marca: 'Volvo', modelo: 'FH16' })
  };
  const response = await handler(event);

  expect(response.statusCode).toBe(400);
}, 10000);

// ── Prueba 3: OPTIONS devuelve 200 ────────────────────────────
test('OPTIONS devuelve statusCode 200', async () => {
  const event = { httpMethod: 'OPTIONS' };
  const response = await handler(event);

  expect(response.statusCode).toBe(200);
}, 10000);

// ── Prueba 4: Método no permitido ─────────────────────────────
test('DELETE devuelve 405', async () => {
  const event = { httpMethod: 'DELETE' };
  const response = await handler(event);

  expect(response.statusCode).toBe(405);
}, 10000);

// ── Prueba 5: POST exitoso devuelve 201 ───────────────────────
test('POST completo devuelve 201', async () => {
  mockSend.mockResolvedValueOnce({});

  const event = {
    httpMethod: 'POST',
    body: JSON.stringify({
      placa: 'ABC123',
      marca: 'Volvo',
      modelo: 'FH16',
      anio: '2022',
      estado: 'Activo',
      gps_device_id: 'GPS-001'
    })
  };
  const response = await handler(event);

  expect(response.statusCode).toBe(201);
}, 10000);