/**
 * GenStudio — LLM-powered game recipe generation
 * 
 * Two endpoints:
 * 1. generateRecipe: Takes a freeform game idea → returns top-level nodes + connections
 * 2. generateChildren: Takes a parent node → returns 2-4 child nodes with properties
 */

import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";

/* ─── Shared category list for validation ─── */
const CATEGORIES = [
  "character", "mechanic", "environment", "economy",
  "narrative", "audio", "social", "meta",
] as const;

/* ─── JSON Schema for structured LLM responses ─── */

const RECIPE_SCHEMA = {
  name: "game_recipe",
  strict: true,
  schema: {
    type: "object",
    properties: {
      title: { type: "string", description: "Short game title (2-4 words)" },
      description: { type: "string", description: "One-sentence game pitch" },
      nodes: {
        type: "array",
        description: "4-6 top-level game design nodes",
        items: {
          type: "object",
          properties: {
            id: { type: "string", description: "Unique node ID like node-1, node-2, etc." },
            category: { type: "string", enum: CATEGORIES, description: "Node category" },
            title: { type: "string", description: "Node title (2-4 words)" },
            description: { type: "string", description: "1-2 sentence description of this game element" },
            vibe: { type: "string", description: "Emoji + short vibe label, e.g. '🎮 Arcade Fun'" },
            aiReason: { type: "string", description: "Why this element matters for the game concept" },
            properties: {
              type: "array",
              description: "2-4 tunable properties for this node",
              items: {
                type: "object",
                properties: {
                  key: { type: "string", description: "Property name" },
                  value: { type: "string", description: "Default value as string" },
                  aiReason: { type: "string", description: "Why this value was chosen" },
                },
                required: ["key", "value", "aiReason"],
                additionalProperties: false,
              },
            },
            suggestedChildren: {
              type: "array",
              description: "2-3 suggested child nodes that could be expanded later",
              items: {
                type: "object",
                properties: {
                  category: { type: "string", enum: CATEGORIES },
                  title: { type: "string" },
                  description: { type: "string" },
                },
                required: ["category", "title", "description"],
                additionalProperties: false,
              },
            },
            emotions: {
              type: "object",
              description: "Emotional hooks this node targets (0-100 scale). Include 1-3 emotions.",
              properties: {
                curiosity: { type: "number" },
                greed: { type: "number" },
                fear: { type: "number" },
                pride: { type: "number" },
                wonder: { type: "number" },
                tension: { type: "number" },
                power: { type: "number" },
                belonging: { type: "number" },
              },
              required: [],
              additionalProperties: false,
            },
          },
          required: ["id", "category", "title", "description", "vibe", "aiReason", "properties", "suggestedChildren", "emotions"],
          additionalProperties: false,
        },
      },
      connections: {
        type: "array",
        description: "Connections between nodes explaining how they relate",
        items: {
          type: "object",
          properties: {
            from: { type: "string", description: "Source node ID" },
            to: { type: "string", description: "Target node ID" },
            label: { type: "string", description: "Short relationship label" },
          },
          required: ["from", "to"],
          additionalProperties: false,
        },
      },
    },
    required: ["title", "description", "nodes", "connections"],
    additionalProperties: false,
  },
};

const CHILDREN_SCHEMA = {
  name: "node_children",
  strict: true,
  schema: {
    type: "object",
    properties: {
      children: {
        type: "array",
        description: "2-4 child nodes for the parent",
        items: {
          type: "object",
          properties: {
            id: { type: "string", description: "Unique child ID" },
            category: { type: "string", enum: CATEGORIES },
            title: { type: "string", description: "Child node title" },
            description: { type: "string", description: "1-2 sentence description" },
            vibe: { type: "string", description: "Emoji + vibe label" },
            aiReason: { type: "string", description: "Why this child matters" },
            properties: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  key: { type: "string" },
                  value: { type: "string" },
                  aiReason: { type: "string" },
                },
                required: ["key", "value", "aiReason"],
                additionalProperties: false,
              },
            },
            emotions: {
              type: "object",
              properties: {
                curiosity: { type: "number" },
                greed: { type: "number" },
                fear: { type: "number" },
                pride: { type: "number" },
                wonder: { type: "number" },
                tension: { type: "number" },
                power: { type: "number" },
                belonging: { type: "number" },
              },
              required: [],
              additionalProperties: false,
            },
          },
          required: ["id", "category", "title", "description", "vibe", "aiReason", "properties", "emotions"],
          additionalProperties: false,
        },
      },
    },
    required: ["children"],
    additionalProperties: false,
  },
};

/* ─── System prompts ─── */

const RECIPE_SYSTEM_PROMPT = `You are GenStudio's AI game designer. You decompose game ideas into structured node graphs.

Given a game idea, create a recipe with 4-6 top-level nodes covering different aspects of the game design. Each node should belong to one of these categories: character, mechanic, environment, economy, narrative, audio, social, meta.

Guidelines:
- Each node needs a clear title (2-4 words), a vivid description, and a vibe (emoji + label like "🎮 Arcade Fun")
- Include 2-4 tunable properties per node with sensible defaults and AI reasoning
- Suggest 2-3 children per node that could be expanded later
- Add emotional hooks (curiosity, greed, fear, pride, wonder, tension, power, belonging) scored 0-100
- Create 3-6 connections between nodes showing how game elements relate
- Make the design feel cohesive — nodes should reference each other's themes
- Be creative and specific to the game idea, not generic
- Use varied categories — don't make everything a "mechanic"`;

const CHILDREN_SYSTEM_PROMPT = `You are GenStudio's AI game designer. You generate detailed child nodes for a parent game design node.

Given a parent node and the overall game context, generate 2-4 child nodes that break down the parent into more specific, implementable pieces.

Guidelines:
- Children should be more specific/granular than the parent
- Each child needs properties with AI reasoning
- Vibes should be consistent with the parent's vibe
- Emotional hooks should relate to the parent's emotions
- Be creative and specific, not generic`;

/* ─── Router ─── */

export const generateRouter = router({
  /**
   * Generate a full game recipe from a freeform idea
   */
  recipe: publicProcedure
    .input(z.object({
      idea: z.string().min(3).max(500),
    }))
    .mutation(async ({ input }) => {
      const result = await invokeLLM({
        messages: [
          { role: "system", content: RECIPE_SYSTEM_PROMPT },
          { role: "user", content: `Game idea: "${input.idea}"\n\nDecompose this into a game recipe with 4-6 top-level nodes, properties, connections, and emotional hooks.` },
        ],
        response_format: {
          type: "json_schema",
          json_schema: RECIPE_SCHEMA,
        },
      });

      const content = result.choices[0]?.message?.content;
      if (!content || typeof content !== "string") {
        throw new Error("LLM returned empty response");
      }

      try {
        const recipe = JSON.parse(content);
        return recipe as {
          title: string;
          description: string;
          nodes: Array<{
            id: string;
            category: string;
            title: string;
            description: string;
            vibe: string;
            aiReason: string;
            properties: Array<{ key: string; value: string; aiReason: string }>;
            suggestedChildren: Array<{ category: string; title: string; description: string }>;
            emotions: Record<string, number>;
          }>;
          connections: Array<{ from: string; to: string; label?: string }>;
        };
      } catch (e) {
        throw new Error("Failed to parse LLM response as JSON");
      }
    }),

  /**
   * Generate children for a specific parent node
   */
  children: publicProcedure
    .input(z.object({
      gameTitle: z.string(),
      gameDescription: z.string(),
      parentNode: z.object({
        id: z.string(),
        category: z.string(),
        title: z.string(),
        description: z.string(),
        vibe: z.string().optional(),
      }),
      existingNodeTitles: z.array(z.string()).optional(),
    }))
    .mutation(async ({ input }) => {
      const existingContext = input.existingNodeTitles?.length
        ? `\nExisting nodes in the recipe: ${input.existingNodeTitles.join(", ")}`
        : "";

      const result = await invokeLLM({
        messages: [
          { role: "system", content: CHILDREN_SYSTEM_PROMPT },
          {
            role: "user",
            content: `Game: "${input.gameTitle}" — ${input.gameDescription}${existingContext}\n\nParent node: "${input.parentNode.title}" (${input.parentNode.category})${input.parentNode.vibe ? ` with vibe ${input.parentNode.vibe}` : ""}\nDescription: ${input.parentNode.description}\n\nGenerate 2-4 child nodes that break this down into specific, implementable pieces.`,
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: CHILDREN_SCHEMA,
        },
      });

      const content = result.choices[0]?.message?.content;
      if (!content || typeof content !== "string") {
        throw new Error("LLM returned empty response");
      }

      try {
        const parsed = JSON.parse(content);
        return parsed as {
          children: Array<{
            id: string;
            category: string;
            title: string;
            description: string;
            vibe: string;
            aiReason: string;
            properties: Array<{ key: string; value: string; aiReason: string }>;
            emotions: Record<string, number>;
          }>;
        };
      } catch (e) {
        throw new Error("Failed to parse LLM response as JSON");
      }
    }),
});
