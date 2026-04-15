import { describe, expect, it, vi } from "vitest";
import { appRouter } from "../routers";
import type { TrpcContext } from "../_core/context";

// Mock invokeLLM to avoid real API calls in tests
vi.mock("../_core/llm", () => ({
  invokeLLM: vi.fn().mockImplementation(async ({ messages }: { messages: Array<{ role: string; content: string }> }) => {
    const userMsg = messages.find(m => m.role === "user")?.content || "";

    // Recipe generation mock
    if (userMsg.includes("Game idea:")) {
      return {
        choices: [{
          message: {
            content: JSON.stringify({
              title: "Test Game",
              description: "A test game for unit testing",
              nodes: [
                {
                  id: "node-1",
                  category: "mechanic",
                  title: "Core Loop",
                  description: "The main gameplay loop",
                  vibe: "🎮 Arcade Fun",
                  aiReason: "Every game needs a core loop",
                  properties: [
                    { key: "Difficulty", value: "Medium", aiReason: "Balanced for testing" },
                  ],
                  suggestedChildren: [
                    { category: "mechanic", title: "Sub Mechanic", description: "A child mechanic" },
                  ],
                  emotions: { curiosity: 80, pride: 60 },
                },
                {
                  id: "node-2",
                  category: "environment",
                  title: "Game World",
                  description: "The world players explore",
                  vibe: "🌍 Vast Open",
                  aiReason: "Exploration drives engagement",
                  properties: [
                    { key: "Size", value: "Large", aiReason: "Encourages exploration" },
                  ],
                  suggestedChildren: [
                    { category: "environment", title: "Biome", description: "A distinct area" },
                  ],
                  emotions: { wonder: 90 },
                },
              ],
              connections: [
                { from: "spark", to: "node-1", label: "core" },
                { from: "spark", to: "node-2", label: "world" },
                { from: "node-1", to: "node-2" },
              ],
            }),
          },
        }],
      };
    }

    // Children generation mock
    if (userMsg.includes("Parent node:")) {
      return {
        choices: [{
          message: {
            content: JSON.stringify({
              children: [
                {
                  id: "child-1",
                  category: "mechanic",
                  title: "Jump Mechanic",
                  description: "How the player jumps",
                  vibe: "🎮 Bouncy",
                  aiReason: "Jumping is fundamental",
                  properties: [
                    { key: "Height", value: "3m", aiReason: "Standard jump height" },
                  ],
                  emotions: { pride: 50 },
                },
                {
                  id: "child-2",
                  category: "mechanic",
                  title: "Dash Mechanic",
                  description: "Quick burst of speed",
                  vibe: "⚡ Fast",
                  aiReason: "Adds mobility options",
                  properties: [
                    { key: "Cooldown", value: "2s", aiReason: "Prevents spam" },
                  ],
                  emotions: { power: 70 },
                },
              ],
            }),
          },
        }],
      };
    }

    throw new Error("Unexpected LLM call");
  }),
}));

function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };
}

describe("generate.recipe", () => {
  it("generates a recipe from a game idea", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.generate.recipe({ idea: "a platformer with gravity mechanics" });

    expect(result).toBeDefined();
    expect(result.title).toBe("Test Game");
    expect(result.description).toContain("test game");
    expect(result.nodes).toHaveLength(2);
    expect(result.nodes[0].id).toBe("node-1");
    expect(result.nodes[0].category).toBe("mechanic");
    expect(result.nodes[0].properties).toHaveLength(1);
    expect(result.nodes[0].suggestedChildren).toHaveLength(1);
    expect(result.connections).toHaveLength(3);
  });

  it("rejects empty ideas", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.generate.recipe({ idea: "ab" })).rejects.toThrow();
  });
});

describe("generate.children", () => {
  it("generates children for a parent node", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.generate.children({
      gameTitle: "Test Game",
      gameDescription: "A test game",
      parentNode: {
        id: "node-1",
        category: "mechanic",
        title: "Core Loop",
        description: "The main gameplay loop",
        vibe: "🎮 Arcade Fun",
      },
      existingNodeTitles: ["Core Loop", "Game World"],
    });

    expect(result).toBeDefined();
    expect(result.children).toHaveLength(2);
    expect(result.children[0].id).toBe("child-1");
    expect(result.children[0].category).toBe("mechanic");
    expect(result.children[0].properties).toHaveLength(1);
    expect(result.children[1].title).toBe("Dash Mechanic");
  });
});
