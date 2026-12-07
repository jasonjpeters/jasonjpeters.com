---
title: The Pipeline Pattern in Laravel Rust
date: 2026-12-07
type: post
description: See how an async Rust pipeline passes a typed context through ordered tasks and exits early when an item needs no more work.
image: ./featured.webp
imageAlt: Data cards moving through three processing gates, with one card diverted onto a side path.
tags:
  - Rust
  - Laravel
  - Software Development
  - pipeline
  - data migration
schemaType: BlogPosting
---

In [The Pipeline Pattern in JavaScript](/posts/the-pipeline-pattern-in-javascript/), I used Laravel's middleware as inspiration for a data importer. The JavaScript runner took an ordered list of tasks and passed each item through them. With Laravel Rust out in beta, I wanted to revisit that pattern and look at what changes when the tasks are async Rust functions.

Laravel released the first beta of Laravel Rust on December 1, 2026. It's a full-stack framework built on Axum and Tokio, with familiar pieces such as routing, typed validation, database queries, and queues. The pipeline here is a small application-level runner. Ordinary Rust functions define the steps and the order they run in. [Introducing Laravel Rust](https://laravel.com/blog/introducing-laravel-for-rust)

I updated the same process I used in the JavaScript post to run on Laravel Rust, adding a UI. The pipeline still takes records from a source and passes each one through an ordered set of tasks.

## Set up a runnable example

In JavaScript, each task returned the context for the runner to pass along. In Rust, each task mutably borrows the same context and returns a result. A pipeline could use that arrangement to normalize dates, validate input, or enrich records with reference data.

This example uses three sample inputs so you can see each outcome. A blank value skips the remaining work, a valid value gets parsed, and malformed input returns an error. You’ll run it as a Laravel Rust console command so you can try the pipeline from the application’s normal entry point.

```sh
laravel new pipeline-example --rust
cd pipeline-example
```

If you already have a Laravel Rust app, use it for the example. Here are the relevant files in the standard app layout.

```text
src/
├── main.rs                      # Existing Laravel CLI entry point
├── lib.rs                       # Existing app library that declares mod console;
└── console/
    ├── mod.rs                   # Add mod pipeline_example;
    └── pipeline_example.rs      # Create this file for the runner, tasks, and command
```

The example adds one file and one module declaration. The scaffold’s `src/main.rs` boots Laravel, and `src/lib.rs` includes the console module.

## Define the context and runner

Create `src/console/pipeline_example.rs` with the imports, the per-item context, and the runner. The next two Rust blocks go in this file in the order shown.

```rust
use std::{future::Future, pin::Pin};

use laravel::console::{command, Console};

struct Context<'input> {
    input: &'input str,
    value: Option<u32>,
    skip: bool,
}

type Task = for<'a, 'input> fn(
    &'a mut Context<'input>,
) -> Pin<Box<dyn Future<Output = laravel::Result<()>> + Send + 'a>>;

async fn run(context: &mut Context<'_>, tasks: &[Task]) -> laravel::Result<()> {
    for task in tasks {
        if context.skip {
            break;
        }

        task(context).await?;
    }

    Ok(())
}
```

Each async function has its own concrete future type. Boxing the futures behind `dyn Future` gives the tasks a common return type so they fit in one slice. The `'input` lifetime belongs to the input string. The shorter `'a` lifetime is the mutable borrow held while one task runs. The runner awaits that task before handing the context to the next one.

## Define the tasks and their order

Append the two tasks and the task list to `src/console/pipeline_example.rs`. The first task sets the skip flag for blank input. The second trims surrounding whitespace and parses the value. The order matters because a blank input would fail to parse if it reached the second task.

```rust
async fn skip_blank(context: &mut Context<'_>) -> laravel::Result<()> {
    context.skip = context.input.trim().is_empty();
    Ok(())
}

async fn parse_value(context: &mut Context<'_>) -> laravel::Result<()> {
    context.value = Some(context.input.trim().parse()?);
    Ok(())
}

const TASKS: &[Task] = &[
    |context| Box::pin(skip_blank(context)),
    |context| Box::pin(parse_value(context)),
];
```

## Run the pipeline from a Laravel command

Append the Laravel console command to `src/console/pipeline_example.rs`. It creates a fresh context for each input. A skip completes successfully and is recorded in the context. A task error returns through `?`, and the command reports it before moving on to the next input.

```rust
#[command("pipeline:example")]
async fn pipeline_example(console: &mut Console) {
    for input in [" 42 ", " ", "invalid"] {
        let mut context = Context {
            input,
            value: None,
            skip: false,
        };

        match run(&mut context, TASKS).await {
            Ok(()) if context.skip => console.line(format!("{input:?}: skipped")),
            Ok(()) => console.line(format!("{input:?}: parsed {:?}", context.value)),
            Err(error) => console.line(format!("{input:?}: {error}")),
        }
    }
}
```

In `src/console/mod.rs`, add this line alongside the existing module declarations so Laravel can discover the command.

```rust
mod pipeline_example;
```

From the app root, the directory containing `Cargo.toml`, run the command.

```sh
laravel pipeline:example
```

You should see these three outcomes.

```text
" 42 ": parsed Some(42)
" ": skipped
"invalid": invalid digit found in string
```

The command supplies sample records and reports each outcome. An async action or job can call the same runner with records from its own source.
