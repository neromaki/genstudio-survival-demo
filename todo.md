# Todo — LLM-Powered Start from Scratch

## Phase 1: Upgrade to full-stack
- [x] Run webdev_add_feature to upgrade to web-db-user
- [x] Verify backend server starts and LLM API key is available

## Phase 2: Backend API endpoint
- [x] Create tRPC generate.recipe mutation for recipe generation
- [x] Create tRPC generate.children mutation for on-demand child expansion

## Phase 3: Frontend wiring
- [x] Update handleSparkSubmit to call LLM API instead of canned data
- [x] Show loading state while LLM generates ("AI is designing your game recipe...")
- [x] Fallback to demo data on LLM failure

## Phase 4: On-demand child generation
- [x] When expanding a node with no children, call generate.children
- [x] Bloom new children into place with staggered animation
- [x] Track generatedChildrenFor to avoid duplicate generation

## Phase 5: Test and polish
- [x] Test with various game ideas (vitest mocks pass)
- [x] Handle edge cases (empty responses, slow LLM)
- [x] Write vitest tests for the generate router (4 tests passing)
