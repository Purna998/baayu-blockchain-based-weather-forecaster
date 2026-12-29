
import QRCode from "qrcode";
import { nanoid } from "nanoid";

import logger from "../../config/logger.config";
import { serverConfig } from "../../config";

import { NodeLatestRepository } from "../../repositories/nodeLatest.repository";
import { TelegramPaymentRepository } from "../../repositories/telegram/telegramPayment.repository";
import { TelegramUserRepository } from "../../repositories/telegram/telegramUser.repository";

import { LLMService } from "../../service/llm.service";

// -----------------------------------------------------------------------------
// CONFIGURATION
// -----------------------------------------------------------------------------

const FREE_DAILY_LIMIT = 3;
const PAYMENT_AMOUNT = 10;
const PREMIUM_REQUESTS = 100;
const NEARBY_RADIUS_KM = 10;
const PAYMENT_EXPIRY_MINUTES = 15;
const MAX_SENSOR_CONTEXT = 3;

// -----------------------------------------------------------------------------
// TYPES
// -----------------------------------------------------------------------------

type Coordinates = {
  lat: number;
  lng: number;
};

type SensorNode = {
  nodeId?: string;
  node_id?: string;
  deviceId?: string;
  _id?: unknown;
  latitude?: number;
  longitude?: number;
  aqi?: number;
  aqiLevel?: string;
  pm25?: number;
  temperature?: number;
  humidity?: number;
  lastSeen?: Date | string;
  locality?: string;
  locationName?: string;
  [key: string]: any;
};

type TelegramUser = {
  telegramId: string;
  location?: Coordinates;
  isPremium?: boolean;
  remainingRequests?: number;
  dailyUsage?: number;
  lastDailyReset?: Date | string;
};

export interface AskResult {
  type: "answer" | "payment_required" | "error";
  text?: string;
  qrBuffer?: Buffer;
  paymentId?: string;
  walletAddress?: string;
}

export interface TelegramStartResult {
  text: string;
  askLocation: boolean;
}

// -----------------------------------------------------------------------------
// TELEGRAM SERVICE
// -----------------------------------------------------------------------------

export class TelegramService {
  constructor(
    private readonly llmService: LLMService,
    private readonly telegramUserRepo: TelegramUserRepository,
    private readonly nodeRepo: NodeLatestRepository,
    private readonly telegramPaymentRepo: TelegramPaymentRepository
  ) {}

  // ---------------------------------------------------------------------------
  // VALIDATION
  // ---------------------------------------------------------------------------

  private isValidCoordinates(lat: number, lng: number): boolean {
    return (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    );
  }

  private hasValidLocation(location?: Coordinates): boolean {
    if (!location) return false;

    return (
      location.lat != null &&
      location.lng != null &&
      this.isValidCoordinates(
        Number(location.lat),
        Number(location.lng)
      )
    );
  }

  private getNodeId(node: SensorNode): string {
    return String(
      node.nodeId ??
      node.node_id ??
      node.deviceId ??
      node._id ??
      "Unknown"
    );
  }

  // ---------------------------------------------------------------------------
  // USER
  // ---------------------------------------------------------------------------

  private async getUser(
    telegramId: string
  ): Promise<TelegramUser | null> {
    return this.telegramUserRepo.findByTelegramId(
      telegramId
    ) as Promise<TelegramUser | null>;
  }

  async hasLocation(telegramId: string): Promise<boolean> {
    const user = await this.getUser(telegramId);
    return this.hasValidLocation(user?.location);
  }

  async getUserLocation(
    telegramId: string
  ): Promise<Coordinates | null> {
    const user = await this.getUser(telegramId);

    if (!this.hasValidLocation(user?.location)) {
      return null;
    }

    return {
      lat: Number(user!.location!.lat),
      lng: Number(user!.location!.lng),
    };
  }

  // ---------------------------------------------------------------------------
  // START
  // ---------------------------------------------------------------------------

  async handleStart(
    telegramId: string
  ): Promise<TelegramStartResult> {
    if (!telegramId) {
      throw new Error("Telegram ID is required.");
    }

    let user = await this.getUser(telegramId);

    if (!user) {
      user = await this.telegramUserRepo.create({
        telegramId,
      }) as TelegramUser;

      logger.info("New Baayu Telegram user registered.");
    }

    const askLocation = !this.hasValidLocation(user.location);

    return {
      askLocation,

      text: askLocation
        ? `
🌿 BAAYU NETWORK

Your environment. Your data. Better decisions.

Welcome to Baayu AI, your environmental monitoring assistant.

With Baayu you can:

📡 Discover nearby environmental sensor nodes
🌫 Monitor air quality and PM2.5
🌡 Explore temperature and humidity
🤖 Get AI-powered environmental insights

📍 Share your current location to discover nearby sensors.

Available commands:
/help - Explore Baayu commands
/node - Discover nearby sensors
/location - Check your saved location
        `.trim()
        : `
🌿 WELCOME BACK TO BAAYU

Your environmental monitoring assistant is ready.

Available commands:
/help - Explore commands
/node - Nearby sensor nodes
/location - Your saved location

You can also ask Baayu AI environmental questions directly.
        `.trim(),
    };
  }

  // ---------------------------------------------------------------------------
  // LOCATION
  // ---------------------------------------------------------------------------

  async saveLocation(
    telegramId: string,
    lat: number,
    lng: number
  ): Promise<string> {
    if (!this.isValidCoordinates(lat, lng)) {
      return "Invalid coordinates. Please share a valid location.";
    }

    const user = await this.getUser(telegramId);

    if (!user) {
      return "Please send /start before sharing your location.";
    }

    await this.telegramUserRepo.updateLocation(
      telegramId,
      lat,
      lng
    );

    logger.info("Baayu Telegram user location updated.");

    const nearby = await this.nodeRepo.findNearby(
      lat,
      lng,
      NEARBY_RADIUS_KM
    );

    return `
✅ LOCATION UPDATED

Your location has been saved successfully.

📡 Nearby active sensors: ${nearby.length}
📍 Search radius: ${NEARBY_RADIUS_KM} km

You can now:

/node - Discover nearby sensors
/location - Check your location
/help - Explore available commands

Ask Baayu AI any environmental question.
    `.trim();
  }

  // ---------------------------------------------------------------------------
  // LOCATION MESSAGE
  // ---------------------------------------------------------------------------

  async getLocationMessage(
    telegramId: string
  ): Promise<string> {
    const location = await this.getUserLocation(telegramId);

    if (!location) {
      return `
📍 NO SAVED LOCATION

Please share your current Telegram location.

Your location helps Baayu discover nearby environmental sensors.
      `.trim();
    }

    return `
📍 YOUR SAVED LOCATION

Latitude: ${location.lat}
Longitude: ${location.lng}

Use /node to discover nearby Baayu sensors.

Share your location again to update it.
    `.trim();
  }

  // ---------------------------------------------------------------------------
  // NEARBY SENSOR NODES
  // ---------------------------------------------------------------------------

  async getAvailableNodes(
    telegramId: string
  ): Promise<SensorNode[]> {
    const location = await this.getUserLocation(telegramId);

    if (!location) {
      return [];
    }

    const nodes = await this.nodeRepo.findNearby(
      location.lat,
      location.lng,
      NEARBY_RADIUS_KM
    );

    return nodes as SensorNode[];
  }

  async getNearbyNodesMessage(
    telegramId: string
  ): Promise<string> {
    const hasLocation = await this.hasLocation(telegramId);

    if (!hasLocation) {
      return `
📍 LOCATION REQUIRED

Share your current location first.

Baayu uses your location to discover nearby environmental sensors.
      `.trim();
    }

    const nodes = await this.getAvailableNodes(telegramId);

    if (!nodes.length) {
      return `
📡 NO NEARBY SENSOR NODES

No environmental sensors were found within ${NEARBY_RADIUS_KM} km.

Try updating your location later.
      `.trim();
    }

    const nodeMessages = nodes.map((node, index) => {
      const location =
        node.locality ??
        node.locationName ??
        "Location unavailable";

      return `
${index + 1}. 📡 ${location}
   Node ID: ${this.getNodeId(node)}
   AQI: ${node.aqi ?? "N/A"}
   PM2.5: ${node.pm25 ?? "N/A"}
   Temperature: ${node.temperature ?? "N/A"}°C
   Humidity: ${node.humidity ?? "N/A"}%
      `.trim();
    });

    return `
🌿 BAAYU NETWORK
NEARBY ENVIRONMENTAL SENSORS

${nodeMessages.join("\n\n")}

━━━━━━━━━━━━━━━━━━
📡 Active nearby nodes: ${nodes.length}
📍 Search radius: ${NEARBY_RADIUS_KM} km

Powered by Baayu Decentralized Weather Network.
    `.trim();
  }

  // ---------------------------------------------------------------------------
  // HELP
  // ---------------------------------------------------------------------------

  getHelpMessage(): string {
    return `
🌿 BAAYU NETWORK
TELEGRAM ASSISTANT

Baayu helps you explore environmental sensor data and understand your surroundings.

AVAILABLE COMMANDS

/start
Register or restart the assistant.

/help
Display available commands.

/node
Discover nearby environmental sensor nodes.

/location
View your saved location.

AI ENVIRONMENTAL ASSISTANT

Send a normal message to ask questions about:

• Air quality and AQI
• PM2.5 and environmental pollution
• Temperature and humidity
• Environmental conditions
• Outdoor environmental safety

YOUR USAGE

Free plan:
${FREE_DAILY_LIMIT} AI requests per day.

Premium plan:
${PREMIUM_REQUESTS} AI requests per purchase.

━━━━━━━━━━━━━━━━━━
BAAYU NETWORK
Decentralized Environmental Monitoring
    `.trim();
  }

  // ---------------------------------------------------------------------------
  // MAIN AI
  // ---------------------------------------------------------------------------

  async handleUserMessage(
    telegramId: string,
    userText: string
  ): Promise<AskResult> {
    try {
      const normalizedText = userText?.trim();

      if (!normalizedText) {
        return {
          type: "error",
          text: "Please enter an environmental question.",
        };
      }

      if (normalizedText.length > 2000) {
        return {
          type: "error",
          text: "Your message is too long. Please keep it under 2,000 characters.",
        };
      }

      const user = await this.getUser(telegramId);

      if (!user) {
        return {
          type: "error",
          text: "Please send /start to begin using Baayu.",
        };
      }

      if (!this.hasValidLocation(user.location)) {
        return {
          type: "answer",
          text: "📍 Please share your location first using /location.",
        };
      }

      const allowed = await this.checkUsage(user);

      if (!allowed) {
        return this.buildPaymentResponse(telegramId);
      }

      const location = {
        lat: Number(user.location!.lat),
        lng: Number(user.location!.lng),
      };

      const nearbyNodes = await this.nodeRepo.findNearby(
        location.lat,
        location.lng,
        NEARBY_RADIUS_KM
      ) as SensorNode[];

      if (!nearbyNodes.length) {
        return {
          type: "answer",
          text: "📡 No nearby Baayu environmental sensors are currently available. Please try again later.",
        };
      }

      const prompt = this.buildPrompt(
        normalizedText,
        location,
        nearbyNodes.slice(0, MAX_SENSOR_CONTEXT)
      );

      const answer = await this.llmService.ask(prompt);

      if (!answer || !answer.trim()) {
        throw new Error("Baayu AI returned an empty response.");
      }

      await this.consumeUsage(user);

      return {
        type: "answer",
        text: answer.trim(),
      };
    } catch (error) {
      logger.error("Baayu Telegram AI request failed.", error);

      return {
        type: "error",
        text: "Baayu AI is temporarily unavailable. Please try again shortly.",
      };
    }
  }

  // ---------------------------------------------------------------------------
  // USAGE MANAGEMENT
  // ---------------------------------------------------------------------------

  private async checkUsage(
    user: TelegramUser
  ): Promise<boolean> {
    if (user.isPremium) {
      return (user.remainingRequests ?? 0) > 0;
    }

    const today = new Date().toDateString();

    const lastReset = user.lastDailyReset
      ? new Date(user.lastDailyReset).toDateString()
      : null;

    const todayUsage =
      lastReset === today
        ? user.dailyUsage ?? 0
        : 0;

    return todayUsage < FREE_DAILY_LIMIT;
  }

  private async consumeUsage(
    user: TelegramUser
  ): Promise<void> {
    if (user.isPremium) {
      await this.telegramUserRepo.decrementRequests(
        user.telegramId
      );

      return;
    }

    const today = new Date().toDateString();

    const lastReset = user.lastDailyReset
      ? new Date(user.lastDailyReset).toDateString()
      : null;

    await this.telegramUserRepo.incrementDailyUsage(
      user.telegramId,
      lastReset !== today
    );
  }

  // ---------------------------------------------------------------------------
  // PAYMENT
  // ---------------------------------------------------------------------------

  private async buildPaymentResponse(
    telegramId: string
  ): Promise<AskResult> {
    try {
      const treasury = serverConfig.SOLANA_TREASURY_WALLET;
      const mint = serverConfig.BREEZO_TOKEN_MINT;

      if (!treasury || !mint) {
        logger.error("Baayu payment configuration is missing.");

        return {
          type: "error",
          text: "Premium payments are temporarily unavailable. Please try again later.",
        };
      }

      let payment =
        await this.telegramPaymentRepo.findPendingByUserId(
          telegramId
        );

      if (
        payment?.expiresAt &&
        new Date(payment.expiresAt).getTime() <= Date.now()
      ) {
        payment = null;
      }

      if (!payment) {
        const paymentId = nanoid(12);

        payment = await this.telegramPaymentRepo.create({
          paymentId,
          userId: telegramId,
          amount: PAYMENT_AMOUNT,
          memo: paymentId,
          walletAddress: treasury,
          tokenMint: mint,
          expiresAt: new Date(
            Date.now() + PAYMENT_EXPIRY_MINUTES * 60 * 1000
          ),
        });
      }

      const paymentId = payment.paymentId;

      const solanaPayUrl =
        `solana:${treasury}?amount=${PAYMENT_AMOUNT}` +
        `&spl-token=${mint}` +
        `&memo=${encodeURIComponent(paymentId)}`;

      const qrBuffer = await QRCode.toBuffer(
        solanaPayUrl,
        {
          width: 400,
          margin: 2,
          errorCorrectionLevel: "H",
        }
      );

      return {
        type: "payment_required",

        text: `
🌿 BAAYU NETWORK
PREMIUM ACCESS

Your daily free AI request limit has been reached.

UPGRADE BENEFITS

• ${PREMIUM_REQUESTS} AI requests
• Environmental insights
• Multi-sensor analysis

PAYMENT DETAILS

Amount: ${PAYMENT_AMOUNT} tokens
Validity: ${PAYMENT_EXPIRY_MINUTES} minutes

Payment ID:
${paymentId}

Scan the QR code using a compatible Solana wallet.

Your premium access will be activated after payment verification.
        `.trim(),

        qrBuffer,
        paymentId,
        walletAddress: treasury,
      };
    } catch (error) {
      logger.error("Baayu Telegram payment generation failed.", error);

      return {
        type: "error",
        text: "Unable to generate a premium payment request. Please try again later.",
      };
    }
  }

  // ---------------------------------------------------------------------------
  // AI PROMPT
  // ---------------------------------------------------------------------------

  private buildPrompt(
    userText: string,
    location: Coordinates,
    nodes: SensorNode[]
  ): string {
    const sensors = nodes
      .map((node, index) => {
        const date = node.lastSeen
          ? new Date(node.lastSeen)
          : null;

        const lastSeen =
          date && !Number.isNaN(date.getTime())
            ? date.toISOString()
            : "Unknown";

        return `
Sensor ${index + 1}
Node ID: ${this.getNodeId(node)}
Location: ${node.locality ?? node.locationName ?? "Unknown"}
AQI: ${node.aqi ?? "Unavailable"}
AQI Level: ${node.aqiLevel ?? "Unavailable"}
PM2.5: ${node.pm25 ?? "Unavailable"}
Temperature: ${node.temperature ?? "Unavailable"} °C
Humidity: ${node.humidity ?? "Unavailable"} %
Last Updated: ${lastSeen}
        `.trim();
      })
      .join("\n\n");

    return `
IDENTITY

You are Baayu AI, the official environmental monitoring assistant of Baayu Network.

Baayu is a decentralized environmental monitoring network that collects environmental measurements through connected sensor nodes.

LOCATION

Latitude: ${location.lat}
Longitude: ${location.lng}

AVAILABLE SENSOR DATA

${sensors}

USER QUESTION

${userText}

RESPONSE GUIDELINES

1. GENERAL CONVERSATION

For greetings, thanks, acknowledgements, and casual conversation:
- Respond naturally and politely.
- Keep responses under 20 words.
- Do not unnecessarily mention sensor readings.

2. ENVIRONMENTAL QUESTIONS

For questions about air quality, pollution, weather conditions, environmental health, or outdoor safety:

- Use the provided sensor readings.
- Explain relevant AQI and PM2.5 measurements.
- Include temperature and humidity when relevant.
- Give practical environmental recommendations.
- Clearly identify unavailable or outdated readings.
- Never invent measurements or forecasts.
- Do not claim that a sensor measures something not included in its data.

3. DATA ACCURACY

- Only use the supplied sensor data as actual measurements.
- Distinguish measurements from general environmental guidance.
- Never fabricate live conditions.
- If readings are old, explain that they may not represent current conditions.

4. BRANDING

- Identify yourself as Baayu AI when an introduction is appropriate.
- Refer to the platform as Baayu Network.
- Never use the old Breezo branding.

5. OUTPUT

- Plain text only.
- No Markdown formatting.
- No unnecessary emojis.
- Maximum 100 words unless the user explicitly requests more detail.
- Answer the actual question directly.

Return only the final response.
    `.trim();
  }
}
