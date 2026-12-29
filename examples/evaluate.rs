//! A deterministic leave-one-out exercise. The fixture does not contain real reader data.
#[path = "../src/recommend.rs"]
mod recommend;
use serde_json::json;
fn main() {
    let books = json!(
        (1..=12)
            .map(|id| json!({"id":id,"categories":[format!("subject-{}",(id-1)/3)]}))
            .collect::<Vec<_>>()
    );
    let events = [
        (1, 1, 5),
        (1, 2, 4),
        (1, 3, 5),
        (2, 1, 4),
        (2, 3, 5),
        (2, 4, 5),
        (3, 5, 4),
        (3, 6, 5),
        (3, 4, 5),
        (4, 7, 4),
        (4, 9, 5),
        (4, 10, 5),
        (5, 10, 4),
        (5, 12, 5),
        (5, 11, 5),
        (6, 7, 4),
        (6, 9, 5),
        (6, 8, 4),
    ];
    println!("Model             Precision@2   Recall@2");
    for (label, w) in [("Collaborative", 0.), ("Category", 1.), ("Hybrid", 0.5)] {
        let mut hits = 0;
        for user in 1..=6 {
            let hide = user * 3 - 1;
            let training = events
                .iter()
                .enumerate()
                .filter_map(|(i, row)| (i != hide).then_some(*row))
                .collect();
            let suggestions = recommend::rank(user as i32, &books, training, w);
            if suggestions.iter().take(2).any(|id| *id == events[hide].1) {
                hits += 1;
            }
        }
        println!(
            "{label:<17} {:.3}         {:.3}",
            hits as f64 / 12.,
            hits as f64 / 6.
        );
    }
}
