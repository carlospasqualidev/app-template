import { render, screen } from "@testing-library/react-native";

import { Card } from "@/components/card";
import { Text } from "@/components/text";

describe("Card", () => {
  it("renderiza os filhos", async () => {
    await render(
      <Card>
        <Text>Conteúdo</Text>
      </Card>,
    );
    expect(screen.getByText("Conteúdo")).toBeOnTheScreen();
  });

  it("repassa props de View (ex.: accessibilityLabel)", async () => {
    await render(
      <Card accessibilityLabel="cartão de resumo">
        <Text>x</Text>
      </Card>,
    );
    expect(screen.getByLabelText("cartão de resumo")).toBeOnTheScreen();
  });

  it("renderiza a variante glass", async () => {
    await render(
      <Card variant="glass">
        <Text>vidro</Text>
      </Card>,
    );
    expect(screen.getByText("vidro")).toBeOnTheScreen();
  });

  it("sem accent, não desenha a faixa lateral", async () => {
    await render(
      <Card testID="card">
        <Text>x</Text>
      </Card>,
    );
    expect(screen.getByTestId("card")).not.toHaveStyle({ borderLeftWidth: 4 });
  });

  it("com accent, desenha a faixa lateral de 4 pt", async () => {
    await render(
      <Card testID="card" accent="success">
        <Text>x</Text>
      </Card>,
    );
    expect(screen.getByTestId("card")).toHaveStyle({ borderLeftWidth: 4 });
  });
});
