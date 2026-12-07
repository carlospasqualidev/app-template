import {
  render,
  screen,
  userEvent,
  waitFor,
  within,
} from "@testing-library/react-native";

import { ConfirmDialog } from "@/components/confirmDialog";

describe("ConfirmDialog", () => {
  it("não renderiza conteúdo quando fechado", async () => {
    await render(
      <ConfirmDialog
        visible={false}
        onClose={jest.fn()}
        onConfirm={jest.fn()}
        title="Excluir post"
      />,
    );
    expect(screen.queryByText("Excluir post")).not.toBeOnTheScreen();
  });

  it("mostra título, descrição e ações quando visível", async () => {
    await render(
      <ConfirmDialog
        visible
        onClose={jest.fn()}
        onConfirm={jest.fn()}
        title="Excluir post"
        description="Esta ação não pode ser desfeita."
        confirmLabel="Excluir"
      />,
    );

    expect(screen.getByText("Excluir post")).toBeOnTheScreen();
    expect(
      screen.getByText("Esta ação não pode ser desfeita."),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Excluir" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeOnTheScreen();
  });

  it("mantém a ação negativa antes (à esquerda) da positiva, mesmo destrutiva", async () => {
    await render(
      <ConfirmDialog
        visible
        onClose={jest.fn()}
        onConfirm={jest.fn()}
        title="Excluir post"
        confirmLabel="Excluir"
        destructive
      />,
    );

    const labels = screen
      .getAllByRole("button")
      .map((button) => within(button).queryByText(/^(Cancelar|Excluir)$/))
      .filter(Boolean)
      .map((text) => text?.props.children);

    expect(labels).toEqual(["Cancelar", "Excluir"]);
  });

  it("chama onConfirm e fecha ao confirmar", async () => {
    const onConfirm = jest.fn().mockResolvedValue(undefined);
    const onClose = jest.fn();
    const user = userEvent.setup();
    await render(
      <ConfirmDialog
        visible
        onClose={onClose}
        onConfirm={onConfirm}
        title="Excluir"
        confirmLabel="Excluir"
      />,
    );

    await user.press(screen.getByRole("button", { name: "Excluir" }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("cancela sem chamar onConfirm", async () => {
    const onConfirm = jest.fn();
    const onClose = jest.fn();
    const user = userEvent.setup();
    await render(
      <ConfirmDialog
        visible
        onClose={onClose}
        onConfirm={onConfirm}
        title="Excluir"
      />,
    );

    await user.press(screen.getByRole("button", { name: "Cancelar" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("com requireText, habilita o confirmar só ao digitar a palavra", async () => {
    const user = userEvent.setup();
    await render(
      <ConfirmDialog
        visible
        onClose={jest.fn()}
        onConfirm={jest.fn().mockResolvedValue(undefined)}
        title="Apagar conta"
        confirmLabel="Apagar"
        requireText="APAGAR"
      />,
    );

    const confirm = screen.getByRole("button", { name: "Apagar" });
    expect(confirm).toBeDisabled();

    await user.type(screen.getByPlaceholderText("APAGAR"), "APAGAR");

    expect(confirm).toBeEnabled();
  });
});
