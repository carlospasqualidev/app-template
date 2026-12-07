import { act, screen, userEvent } from "@testing-library/react-native";
import { View as MockView } from "react-native";

import { PostsScreen } from "@/screens/posts";
import { getPosts } from "@/services/posts/postsApi";
import { renderWithProviders } from "@/tests/utils/renderWithProviders";

let mockFlashListOnLoad: (() => void) | undefined;

// O FlashList real só dispara `onLoad` depois de medir o layout; o mock expõe o
// callback para o teste controlar esse momento.
jest.mock("@shopify/flash-list", () => ({
  FlashList: ({
    onLoad,
    accessibilityElementsHidden,
    importantForAccessibility,
  }: {
    onLoad?: () => void;
    accessibilityElementsHidden?: boolean;
    importantForAccessibility?: "auto" | "no-hide-descendants";
  }) => {
    mockFlashListOnLoad = onLoad;
    return (
      <MockView
        testID="posts-list"
        accessibilityElementsHidden={accessibilityElementsHidden}
        importantForAccessibility={importantForAccessibility}
      />
    );
  },
}));

// `sonner-native` é ESM puro e o Feed só usa o toast no erro de exclusão.
jest.mock("@/lib/toast", () => ({ toast: { error: jest.fn() } }));

jest.mock("@/services/posts/postsApi", () => ({
  getPosts: jest.fn(),
  deletePost: jest.fn(),
}));

const mockedGetPosts = jest.mocked(getPosts);

// Antes do `onLoad` a lista está escondida do leitor de tela, e o RNTL ignora
// elementos escondidos por padrão.
function findCoveredList() {
  return screen.findByTestId("posts-list", { includeHiddenElements: true });
}

async function finishListLoad() {
  await act(async () => {
    mockFlashListOnLoad?.();
  });
}

describe("PostsScreen", () => {
  beforeEach(() => {
    mockFlashListOnLoad = undefined;
    mockedGetPosts.mockReset();
    mockedGetPosts.mockResolvedValue([
      { id: 1, title: "Post de teste", body: "Corpo do post" },
    ]);
  });

  it("mantém o skeleton sobre a lista até o FlashList pintar os itens", async () => {
    await renderWithProviders(<PostsScreen />);

    expect(await findCoveredList()).toBeOnTheScreen();
    // Lista montada, mas ainda sem itens pintados: o skeleton não pode sair.
    expect(screen.getByTestId("posts-skeleton")).toBeOnTheScreen();

    await finishListLoad();

    expect(screen.queryByTestId("posts-skeleton")).not.toBeOnTheScreen();
    expect(screen.getByTestId("posts-list")).toBeOnTheScreen();
  });

  it("esconde a lista do leitor de tela enquanto o skeleton a cobre", async () => {
    await renderWithProviders(<PostsScreen />);

    const hiddenList = await findCoveredList();
    expect(hiddenList.props.accessibilityElementsHidden).toBe(true);
    expect(hiddenList.props.importantForAccessibility).toBe(
      "no-hide-descendants",
    );

    await finishListLoad();

    const visibleList = screen.getByTestId("posts-list");
    expect(visibleList.props.accessibilityElementsHidden).toBe(false);
    expect(visibleList.props.importantForAccessibility).toBe("auto");
  });

  it("volta a cobrir a lista com o skeleton quando ela remonta depois de um erro", async () => {
    const user = userEvent.setup();
    const { queryClient } = await renderWithProviders(<PostsScreen />);

    await findCoveredList();
    await finishListLoad();
    expect(screen.queryByTestId("posts-skeleton")).not.toBeOnTheScreen();

    // O refetch falha: a lista sai e a tela mostra o estado de erro.
    mockedGetPosts.mockRejectedValueOnce(new Error("falha de rede"));
    await act(async () => {
      await queryClient.refetchQueries();
    });
    await user.press(
      await screen.findByRole("button", { name: "Tentar novamente" }),
    );

    // A lista remonta: o skeleton precisa voltar a cobri-la até o novo `onLoad`.
    expect(await findCoveredList()).toBeOnTheScreen();
    expect(screen.getByTestId("posts-skeleton")).toBeOnTheScreen();

    await finishListLoad();

    expect(screen.queryByTestId("posts-skeleton")).not.toBeOnTheScreen();
  });
});
