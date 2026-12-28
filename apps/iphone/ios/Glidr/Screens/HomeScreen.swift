import SwiftUI

enum Place: String, CaseIterable { case boards, fins, shapers }

struct HomeScreen: View {
  @Binding var place: Place

  var body: some View {
    Group {
      switch place {
      case .boards: BoardsScreen()
      case .fins: FinsScreen()
      case .shapers: ShapersScreen()
      }
    }
    .navigationBarTitleDisplayMode(.inline)
    .toolbarBackground(Color.paper, for: .navigationBar)
    .toolbarBackgroundVisibility(.visible, for: .navigationBar)
    .toolbar {
      ToolbarItem(placement: .topBarLeading) { logo }.bare()
      ToolbarItem(placement: .topBarTrailing) { places }.bare()
    }
  }

  private var logo: some View {
    Image(.logo).resizable().scaledToFit().frame(height: 28).foregroundStyle(Color.ink).fixedSize().padding(.leading, 4)
      .accessibilityLabel("Glidr").accessibilityAddTraits(.isHeader)
  }

  private var places: some View {
    HStack(spacing: 0) {
      ForEach(Place.allCases, id: \.self) { option in
        let isOn = option == place
        Button { place = option } label: {
          Text(option.rawValue.capitalized).font(.smallStrong).foregroundStyle(isOn ? Color.brand : .mid)
            .padding(.horizontal, 16).frame(minHeight: 44)
            .background(isOn ? Color.brandSoft : .clear, in: .capsule)
            .contentShape(.capsule)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
        .accessibilityIdentifier("go-\(option.rawValue)")
      }
    }
    .fixedSize()
    .dynamicTypeSize(...DynamicTypeSize.large)
    .sensoryFeedback(.selection, trigger: place)
  }
}
