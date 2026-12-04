const round = (value, decimals = 2) => {
  const factor = 10 ** decimals;
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
};

const gcd = (a, b) => {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
};

const assertFiniteNumber = (value, name) => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Parameter "${name}" must be a finite number.`);
  }
};

export const TOOLS = [
  {
    name: "calculate_percentage",
    description:
      "Calculate percentages deterministically: percent of a number, what percent A is of B, percentage change (increase/decrease), or add/subtract a percentage (discount, tax, markup).",
    inputSchema: {
      type: "object",
      properties: {
        mode: {
          type: "string",
          enum: [
            "percent_of",
            "what_percent",
            "percent_change",
            "add_percent",
            "subtract_percent",
          ],
          description:
            "Calculation mode: percent_of (a% of b), what_percent (a is what % of b), percent_change (% change from a to b), add_percent (a + b%), subtract_percent (a - b%).",
        },
        a: {
          type: "number",
          description:
            "First number (percentage for percent_of; part for what_percent; original value for percent_change/add_percent/subtract_percent).",
        },
        b: {
          type: "number",
          description:
            "Second number (base value for percent_of/what_percent; new value for percent_change; percentage for add_percent/subtract_percent).",
        },
      },
      required: ["mode", "a", "b"],
      additionalProperties: false,
    },
  },
  {
    name: "calculate_body_fat_navy",
    description:
      "Estimate body fat percentage using the standard US Navy circumference method (metric cm or imperial inches).",
    inputSchema: {
      type: "object",
      properties: {
        sex: {
          type: "string",
          enum: ["male", "female"],
          description: "Biological sex used by the US Navy circumference formula.",
        },
        unit: {
          type: "string",
          enum: ["cm", "in"],
          default: "cm",
          description: "Measurement unit: cm (default) or in.",
        },
        height: { type: "number", description: "Standing height in cm or in." },
        neck: { type: "number", description: "Neck circumference in cm or in." },
        waist: { type: "number", description: "Waist circumference in cm or in." },
        hip: {
          type: "number",
          description: "Hip circumference in cm or in (required for female).",
        },
      },
      required: ["sex", "height", "neck", "waist"],
      additionalProperties: false,
    },
  },
  {
    name: "calculate_image_resize_budget",
    description:
      "Compute proportional target image dimensions, simplified aspect ratio, megapixel count, and estimated compressed file sizes (WebP, JPEG, PNG).",
    inputSchema: {
      type: "object",
      properties: {
        width: { type: "number", description: "Original image width in pixels." },
        height: { type: "number", description: "Original image height in pixels." },
        targetWidth: {
          type: "number",
          description: "Optional desired output width in pixels.",
        },
        targetHeight: {
          type: "number",
          description: "Optional desired output height in pixels.",
        },
      },
      required: ["width", "height"],
      additionalProperties: false,
    },
  },
  {
    name: "calculate_pdf_sheet_plan",
    description:
      "Plan PDF printing or merging: compute physical sheets required given page count, duplex (double-sided), and pages-per-sheet (n-up) settings.",
    inputSchema: {
      type: "object",
      properties: {
        pageCount: {
          type: "integer",
          minimum: 1,
          description: "Total logical pages in the PDF.",
        },
        duplex: {
          type: "boolean",
          default: true,
          description: "Whether printing double-sided (default true).",
        },
        pagesPerSide: {
          type: "integer",
          enum: [1, 2, 4, 6, 9],
          default: 1,
          description: "Logical pages placed on one physical side (n-up).",
        },
        paperSize: {
          type: "string",
          enum: ["A4", "Letter", "Legal", "A5"],
          default: "A4",
          description: "Paper format.",
        },
      },
      required: ["pageCount"],
      additionalProperties: false,
    },
  },
  {
    name: "convert_units",
    description:
      "Convert deterministically between common length, weight, digital data storage (decimal KB/MB/GB & binary KiB/MiB/GiB), and temperature units.",
    inputSchema: {
      type: "object",
      properties: {
        value: { type: "number", description: "Numeric value to convert." },
        from: {
          type: "string",
          description:
            "Source unit (e.g., mm, cm, m, km, in, ft, yd, mi, g, kg, oz, lb, B, KB, MB, GB, KiB, MiB, GiB, C, F, K).",
        },
        to: {
          type: "string",
          description: "Target unit in the same measurement category.",
        },
      },
      required: ["value", "from", "to"],
      additionalProperties: false,
    },
  },
];

const LINEAR_CATEGORIES = {
  length: {
    mm: 0.001,
    cm: 0.01,
    m: 1,
    km: 1000,
    in: 0.0254,
    ft: 0.3048,
    yd: 0.9144,
    mi: 1609.344,
  },
  weight: {
    mg: 0.001,
    g: 1,
    kg: 1000,
    oz: 28.349523125,
    lb: 453.59237,
  },
  data: {
    B: 1,
    KB: 1000,
    MB: 1000 ** 2,
    GB: 1000 ** 3,
    TB: 1000 ** 4,
    KiB: 1024,
    MiB: 1024 ** 2,
    GiB: 1024 ** 3,
    TiB: 1024 ** 4,
  },
};

const PAPER_DIMS_MM = {
  A4: { widthMm: 210, heightMm: 297 },
  Letter: { widthMm: 215.9, heightMm: 279.4 },
  Legal: { widthMm: 215.9, heightMm: 355.6 },
  A5: { widthMm: 148, heightMm: 210 },
};

export function executeTool(name, args = {}) {
  switch (name) {
    case "calculate_percentage": {
      const { mode, a, b } = args;
      assertFiniteNumber(a, "a");
      assertFiniteNumber(b, "b");
      let result;
      let formula;

      if (mode === "percent_of") {
        result = (a / 100) * b;
        formula = `${a}% of ${b}`;
      } else if (mode === "what_percent") {
        if (b === 0) throw new Error('Parameter "b" cannot be 0 for what_percent.');
        result = (a / b) * 100;
        formula = `(${a} / ${b}) * 100`;
      } else if (mode === "percent_change") {
        if (a === 0) throw new Error('Parameter "a" cannot be 0 for percent_change.');
        result = ((b - a) / Math.abs(a)) * 100;
        formula = `((${b} - ${a}) / |${a}|) * 100`;
      } else if (mode === "add_percent") {
        result = a * (1 + b / 100);
        formula = `${a} + ${b}%`;
      } else if (mode === "subtract_percent") {
        result = a * (1 - b / 100);
        formula = `${a} - ${b}%`;
      } else {
        throw new Error(`Unsupported mode "${mode}".`);
      }

      return {
        mode,
        a,
        b,
        formula,
        result: round(result, 4),
        isPercentageOutput: mode === "what_percent" || mode === "percent_change",
        sourceUrl: "https://duotools.online/en/tools/percentage-calculator",
      };
    }

    case "calculate_body_fat_navy": {
      const { sex, unit = "cm", height, neck, waist, hip } = args;
      assertFiniteNumber(height, "height");
      assertFiniteNumber(neck, "neck");
      assertFiniteNumber(waist, "waist");
      if (height <= 0 || neck <= 0 || waist <= 0) {
        throw new Error("Height, neck, and waist measurements must be positive.");
      }

      const toCm = (v) => (unit === "in" ? v * 2.54 : v);
      const h = toCm(height);
      const n = toCm(neck);
      const w = toCm(waist);

      let bodyFatPercent;
      if (sex === "male") {
        if (w <= n) {
          throw new Error("Waist circumference must exceed neck circumference.");
        }
        bodyFatPercent =
          495 /
            (1.0324 - 0.19077 * Math.log10(w - n) + 0.15456 * Math.log10(h)) -
          450;
      } else if (sex === "female") {
        assertFiniteNumber(hip, "hip");
        if (hip <= 0) throw new Error("Hip circumference must be positive.");
        const hi = toCm(hip);
        if (w + hi <= n) {
          throw new Error("Waist + hip must exceed neck circumference.");
        }
        bodyFatPercent =
          495 /
            (1.29579 -
              0.35004 * Math.log10(w + hi - n) +
              0.221 * Math.log10(h)) -
          450;
      } else {
        throw new Error('Parameter "sex" must be "male" or "female".');
      }

      const clamped = Math.max(2, Math.min(70, bodyFatPercent));
      const category =
        sex === "male"
          ? clamped < 6
            ? "Essential fat"
            : clamped < 14
              ? "Athletes"
              : clamped < 18
                ? "Fitness"
                : clamped < 25
                  ? "Average"
                  : "Above average"
          : clamped < 14
            ? "Essential fat"
            : clamped < 21
              ? "Athletes"
              : clamped < 25
                ? "Fitness"
                : clamped < 32
                  ? "Average"
                  : "Above average";

      return {
        sex,
        unit,
        bodyFatPercent: round(clamped, 1),
        leanMassPercent: round(100 - clamped, 1),
        category,
        disclaimer: "Informational US Navy circumference estimate, not medical advice.",
        sourceUrl: "https://duotools.online/en/tools/body-fat-percentage-calculator",
      };
    }

    case "calculate_image_resize_budget": {
      const { width, height, targetWidth, targetHeight } = args;
      assertFiniteNumber(width, "width");
      assertFiniteNumber(height, "height");
      if (width <= 0 || height <= 0) {
        throw new Error("Width and height must be positive numbers.");
      }

      let outWidth = Math.round(width);
      let outHeight = Math.round(height);

      if (targetWidth !== undefined && targetHeight !== undefined) {
        assertFiniteNumber(targetWidth, "targetWidth");
        assertFiniteNumber(targetHeight, "targetHeight");
        outWidth = Math.max(1, Math.round(targetWidth));
        outHeight = Math.max(1, Math.round(targetHeight));
      } else if (targetWidth !== undefined) {
        assertFiniteNumber(targetWidth, "targetWidth");
        outWidth = Math.max(1, Math.round(targetWidth));
        outHeight = Math.max(1, Math.round((outWidth / width) * height));
      } else if (targetHeight !== undefined) {
        assertFiniteNumber(targetHeight, "targetHeight");
        outHeight = Math.max(1, Math.round(targetHeight));
        outWidth = Math.max(1, Math.round((outHeight / height) * width));
      }

      const divisor = gcd(outWidth, outHeight);
      const pixels = outWidth * outHeight;

      return {
        original: { width: Math.round(width), height: Math.round(height) },
        output: {
          width: outWidth,
          height: outHeight,
          aspectRatio: `${outWidth / divisor}:${outHeight / divisor}`,
          aspectRatioDecimal: round(outWidth / outHeight, 4),
          megapixels: round(pixels / 1_000_000, 2),
        },
        estimatedFileSizeKB: {
          webpQ80: round((pixels * 0.22) / 1024, 1),
          jpegQ80: round((pixels * 0.34) / 1024, 1),
          pngLossless: round((pixels * 1.15) / 1024, 1),
        },
        sourceUrl: "https://duotools.online/en/tools/image-compressor",
      };
    }

    case "calculate_pdf_sheet_plan": {
      const { pageCount, duplex = true, pagesPerSide = 1, paperSize = "A4" } = args;
      if (!Number.isInteger(pageCount) || pageCount < 1) {
        throw new Error('Parameter "pageCount" must be a positive integer.');
      }
      if (![1, 2, 4, 6, 9].includes(pagesPerSide)) {
        throw new Error('Parameter "pagesPerSide" must be one of 1, 2, 4, 6, 9.');
      }
      const dims = PAPER_DIMS_MM[paperSize];
      if (!dims) throw new Error(`Unsupported paperSize "${paperSize}".`);

      const printedSides = Math.ceil(pageCount / pagesPerSide);
      const physicalSheets = duplex ? Math.ceil(printedSides / 2) : printedSides;
      const blankSides = duplex ? physicalSheets * 2 - printedSides : 0;

      return {
        pageCount,
        duplex,
        pagesPerSide,
        paperSize,
        paperDimensionsMm: dims,
        printedSides,
        physicalSheets,
        blankSides,
        sourceUrl: "https://duotools.online/en/tools/pdf-merge",
      };
    }

    case "convert_units": {
      const { value, from, to } = args;
      assertFiniteNumber(value, "value");

      const tempUnits = new Set(["C", "F", "K"]);
      if (tempUnits.has(from) && tempUnits.has(to)) {
        let celsius = value;
        if (from === "F") celsius = ((value - 32) * 5) / 9;
        if (from === "K") celsius = value - 273.15;

        let out = celsius;
        if (to === "F") out = (celsius * 9) / 5 + 32;
        if (to === "K") out = celsius + 273.15;

        return {
          category: "temperature",
          input: { value, unit: from },
          output: { value: round(out, 4), unit: to },
          sourceUrl: "https://duotools.online/en/categories/calculators",
        };
      }

      for (const [category, table] of Object.entries(LINEAR_CATEGORIES)) {
        if (from in table && to in table) {
          const base = value * table[from];
          const out = base / table[to];
          return {
            category,
            input: { value, unit: from },
            output: { value: round(out, 6), unit: to },
            sourceUrl: "https://duotools.online/en/categories/calculators",
          };
        }
      }

      throw new Error(
        `Cannot convert from "${from}" to "${to}". Both units must belong to the same supported category (length, weight, data, or temperature).`
      );
    }

    default:
      throw new Error(`Unknown tool "${name}".`);
  }
}
