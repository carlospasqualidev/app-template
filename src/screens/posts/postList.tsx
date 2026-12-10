import { FlashList } from "@shopify/flash-list";
import { Trash2 } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { StyleSheet, useUnistyles } from "react-native-unistyles";

import { Card } from "@/components/card";
import { Text } from "@/components/text";
import type { Post } from "@/services/posts/postsApi";

import { PostListSkeleton } from "./postListSkeleton";

interface PostListProps {
  posts: Post[];
  refreshing: boolean;
  onRefresh: () => void;
  onDeletePress: (post: Post) => void;
}

function Separator() {
  return <View style={styles.separator} />;
}

export function PostList({
  posts,
  refreshing,
  onRefresh,
  onDeletePress,
}: PostListProps) {
  const { theme } = useUnistyles();
  const deleteIconColor = theme.colors.destructive;
  // O FlashList não pinta itens no 1º frame (mede o layout antes); o skeleton
  // cobre a lista até o `onLoad`. O estado vive aqui para recomeçar a cada
  // montagem da lista (ex.: depois de erro ou de lista vazia).
  const [isListLoaded, setIsListLoaded] = useState(false);

  const renderItem = useCallback(
    ({ item }: { item: Post }) => {
      return (
        <Card>
          <View style={styles.cardRow}>
            <Text
              variant="p2"
              weight="semibold"
              numberOfLines={2}
              style={styles.cardTitle}
            >
              {item.title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Excluir post"
              // Ícone de 18 + 13 de cada lado = alvo de 44.
              hitSlop={13}
              onPress={() => onDeletePress(item)}
            >
              <Trash2 size={18} color={deleteIconColor} />
            </Pressable>
          </View>
          <Text variant="p3" color="muted" numberOfLines={2}>
            {item.body}
          </Text>
        </Card>
      );
    },
    [deleteIconColor, onDeletePress],
  );

  return (
    <>
      <FlashList
        data={posts}
        renderItem={renderItem}
        keyExtractor={(item) => String(item.id)}
        ItemSeparatorComponent={Separator}
        contentContainerStyle={styles.listContent}
        onRefresh={onRefresh}
        refreshing={refreshing}
        showsVerticalScrollIndicator={false}
        onLoad={() => setIsListLoaded(true)}
        accessibilityElementsHidden={!isListLoaded}
        importantForAccessibility={
          isListLoaded ? "auto" : "no-hide-descendants"
        }
      />
      {isListLoaded ? null : (
        <View
          testID="posts-skeleton"
          style={styles.skeletonOverlay}
          pointerEvents="none"
        >
          <PostListSkeleton />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  skeletonOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.colors.background,
  },
  listContent: {
    paddingBottom: theme.gap(11) + rt.insets.bottom,
  },
  separator: {
    height: theme.gap(1.5),
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.gap(1),
  },
  cardTitle: {
    flex: 1,
  },
}));
