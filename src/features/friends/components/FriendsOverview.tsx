import { Reveal } from "@/components/motion/Reveal";
import { ListGroup } from "@/components/ui/ListGroup";
import { FriendshipListItem } from "@/features/friends/components/FriendshipListItem";
import { hasPendingBalance } from "@/features/splits/components/balanceLines";
import type { PersonBalance } from "@/features/splits/domain/models";
import type {
  Friendship,
  FriendshipOverview,
} from "@/features/friends/domain/models/Friendship";

type FriendsSection = "incoming" | "outgoing" | "friends";

type FriendsOverviewProps = {
  overview: FriendshipOverview;
  balances?: PersonBalance[];
  sections?: FriendsSection[];
  friendsTitle?: string;
  friendsEmpty?: string;
  incomingTitle?: string;
};

function byName(a: Friendship, b: Friendship) {
  const nameOf = (friendship: Friendship) =>
    friendship.friend.display_name ?? friendship.friend.username ?? "";
  return nameOf(a).localeCompare(nameOf(b), "es");
}

function byBalanceThenName(balances: PersonBalance[]) {
  const balanceById = new Map(balances.map((item) => [item.profile.id, item]));
  return (a: Friendship, b: Friendship) => {
    const aPending = hasPendingBalance(balanceById.get(a.friend.id));
    const bPending = hasPendingBalance(balanceById.get(b.friend.id));
    if (aPending !== bPending) return aPending ? -1 : 1;
    return byName(a, b);
  };
}

export function FriendsOverview({
  overview,
  balances = [],
  sections = ["incoming", "outgoing", "friends"],
  friendsTitle,
  friendsEmpty,
  incomingTitle = "Solicitudes recibidas",
}: FriendsOverviewProps) {
  const groups: {
    key: FriendsSection;
    title: string;
    items: Friendship[];
    empty: string;
  }[] = [
    {
      key: "incoming",
      title: incomingTitle,
      items: overview.incoming,
      empty: "No tienes solicitudes pendientes.",
    },
    {
      key: "outgoing",
      title: "Solicitudes enviadas",
      items: overview.outgoing,
      empty: "No has enviado solicitudes.",
    },
    {
      key: "friends",
      title:
        friendsTitle ??
        `Amigos${overview.friends.length ? ` · ${overview.friends.length}` : ""}`,
      items: [...overview.friends].sort(byBalanceThenName(balances)),
      empty:
        friendsEmpty ??
        "Aún no tienes amigos. Búscalos por su @username en Agregar amigos.",
    },
  ];

  return (
    <>
      {groups
        .filter((group) => sections.includes(group.key))
        .map((group) => {
          const items =
            group.key === "friends" && friendsEmpty
              ? group.items.filter((friendship) =>
                  balances.some((item) => item.profile.id === friendship.friend.id),
                )
              : group.items;
          return (
            <Reveal key={group.key}>
              <ListGroup title={group.title}>
                {items.length === 0 ? (
                  <li className="px-4 py-4 text-sm text-muted-foreground">
                    {group.empty}
                  </li>
                ) : (
                  items.map((friendship) => (
                    <FriendshipListItem
                      key={friendship.id}
                      friendship={friendship}
                      balance={balances.find(
                        (item) => item.profile.id === friendship.friend.id,
                      )}
                    />
                  ))
                )}
              </ListGroup>
            </Reveal>
          );
        })}
    </>
  );
}
