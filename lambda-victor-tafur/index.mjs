import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  ScanCommand,
} from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({
  region: process.env.AWS_REGION || "us-east-1",
});
const docClient = DynamoDBDocumentClient.from(client);
const TABLE_NAME = "Camiones";

const headers = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
};

export const handler = async (event) => {
  const method = event.httpMethod || event.requestContext?.http?.method;

  if (method === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }

  try {
    // ─── GET → Listar todos ──────────────────────────────────────────────────
    if (method === "GET") {
      const command = new ScanCommand({ TableName: TABLE_NAME });
      const result = await docClient.send(command);
      const items = (result.Items || []).sort(
        (a, b) => new Date(b.created_at) - new Date(a.created_at),
      );
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ camiones: items }),
      };
    }

    // ─── POST → Registrar nuevo ──────────────────────────────────────────────
    if (method === "POST") {
      const body = JSON.parse(event.body || "{}");
      const { placa, marca, modelo, anio, estado, gps_device_id } = body;

      if (!placa || !marca || !modelo || !anio || !estado) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({
            error: "Campos obligatorios: placa, marca, modelo, anio, estado",
          }),
        };
      }

      const item = {
        placa: placa.trim().toUpperCase(), // ← minúscula, igual que la tabla
        marca: marca.trim(),
        modelo: modelo.trim(),
        anio: anio.trim(),
        estado: estado.trim(),
        gps_device_id: (gps_device_id || "").trim(),
        created_at: new Date().toISOString(),
      };

      const command = new PutCommand({
        TableName: TABLE_NAME,
        Item: item,
        ConditionExpression: "attribute_not_exists(placa)", // ← minúscula
      });

      await docClient.send(command);

      return {
        statusCode: 201,
        headers,
        body: JSON.stringify({
          message: "Camión registrado exitosamente",
          camion: item,
        }),
      };
    }

    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: "Método no permitido" }),
    };
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") {
      return {
        statusCode: 409,
        headers,
        body: JSON.stringify({ error: "Ya existe un camión con esa placa" }),
      };
    }
    console.error("Error Lambda:", error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: "Error interno del servidor" }),
    };
  }
};
