import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch, Redirect } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import RecipeBuilder from "./pages/RecipeBuilder";

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Switch>
            {/* Skip the home screen — go straight to the Don't Starve project */}
            <Route path="/">
              <Redirect to="/build?template=survival" />
            </Route>
            <Route path="/build" component={RecipeBuilder} />
            <Route path="/recipe" component={RecipeBuilder} />
          </Switch>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
