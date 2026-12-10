import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CloudOff, Newspaper } from "lucide-react-native";
import { useState } from "react";

import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/confirmDialog";
import { Empty } from "@/components/empty";
import { Screen } from "@/components/screen";
import { toast } from "@/lib/toast";
import { deletePost, getPosts, type Post } from "@/services/posts/postsApi";

import { PostList } from "./postList";
import { PostListSkeleton } from "./postListSkeleton";
import { postKeys } from "./queryKeys";

export function PostsScreen() {
  const queryClient = useQueryClient();
  const [postToDelete, setPostToDelete] = useState<Post | null>(null);

  const { data, isPending, isError, refetch, isRefetching } = useQuery({
    queryKey: postKeys.list(),
    queryFn: getPosts,
    staleTime: 60_000,
  });

  const deleteMutation = useMutation({
    mutationFn: deletePost,
    onMutate: async (id: number) => {
      await queryClient.cancelQueries({ queryKey: postKeys.list() });
      const previous = queryClient.getQueryData<Post[]>(postKeys.list());
      queryClient.setQueryData<Post[]>(postKeys.list(), (old) =>
        old?.filter((post) => post.id !== id),
      );
      return { previous };
    },
    onError: (_error, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(postKeys.list(), context.previous);
      }
      toast.error("Falha ao excluir o post.");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: postKeys.list() });
    },
  });

  return (
    <Screen
      title="Feed"
      description="Novidades da sua equipe."
      scrollable={false}
    >
      {isPending ? (
        <PostListSkeleton />
      ) : isError ? (
        <Empty
          icon={CloudOff}
          title="Não foi possível carregar o feed"
          description="Verifique sua conexão e tente novamente."
          action={
            <Button variant="outline" onPress={() => refetch()}>
              Tentar novamente
            </Button>
          }
        />
      ) : data.length === 0 ? (
        <Empty
          icon={Newspaper}
          title="Nenhum post"
          description="Quando houver conteúdo, ele aparece aqui."
        />
      ) : (
        <PostList
          posts={data}
          refreshing={isRefetching}
          onRefresh={refetch}
          onDeletePress={setPostToDelete}
        />
      )}

      <ConfirmDialog
        visible={postToDelete !== null}
        onClose={() => setPostToDelete(null)}
        onConfirm={async () => {
          if (postToDelete) {
            await deleteMutation.mutateAsync(postToDelete.id);
          }
        }}
        title="Excluir post?"
        description={
          postToDelete
            ? `O post "${postToDelete.title}" será excluído.`
            : undefined
        }
        confirmLabel="Excluir"
        destructive
      />
    </Screen>
  );
}
